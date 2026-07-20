// services/gemini-live.js
// Server-to-server bridge to the Gemini Live API (native audio).
//
// VERIFIED AGAINST THE DOCS, July 2026 — the three numbers that break silently
// if you get them wrong:
//   input   raw 16-bit PCM,  16 kHz, little-endian
//   output  raw 16-bit PCM,  24 kHz, little-endian    ← 16-BIT at 24 kHz.
//                                                       Not "24-bit". Coding 24-bit
//                                                       yields noise, not an error.
//   model   gemini-2.5-flash-native-audio-preview-12-2025 (or gemini-3.1-flash-live-preview)
//                                                     ← NOT plain "gemini-2.5-flash"
//
// Uses Node 22's global WebSocket client. No SDK, no npm install.
// Tools are the SAME jarvis-skills the Claude path uses — the tools are the asset,
// the model is a swappable service.

const HOST = 'wss://generativelanguage.googleapis.com';
const ENDPOINT = '/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

const MODEL = process.env.GEMINI_LIVE_MODEL || 'gemini-2.5-flash-native-audio-preview-12-2025';
const VOICE = process.env.GEMINI_LIVE_VOICE || 'Charon';   // deepest preset — closest to a silverback

function getApiKey() {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || null;
}
function isConfigured() { return !!getApiKey(); }
function hasWebSocket() { return typeof globalThis.WebSocket === 'function'; }

/**
 * Sanity-check the key SHAPE before we open a socket. Never returns the key.
 * An OAuth/ephemeral token connects and then dies an hour later, which is a
 * miserable thing to debug at 3am — better to say so up front.
 */
function keyShape() {
  const k = getApiKey();
  if (!k) return { ok: false, note: 'GEMINI_API_KEY not set' };
  if (/^AIza[A-Za-z0-9_\-]{30,}$/.test(k)) return { ok: true, note: null };
  if (/^ya29\.|^AQ\.|^auth_tokens\//.test(k)) {
    return { ok: false, note: 'That looks like an OAuth or ephemeral token, not an AI Studio API key. It will expire in about an hour. Get one at aistudio.google.com/apikey — it starts with AIzaSy.' };
  }
  return { ok: false, note: 'Key does not match the expected AI Studio format (AIzaSy…, 39 chars). It may still work; if setup fails, check aistudio.google.com/apikey.' };
}

/**
 * Convert Anthropic-style tool schemas to Gemini functionDeclarations.
 * Same tools, same handlers, different wire format — this is the whole cost of
 * keeping the model swappable.
 */
function toGeminiTools(schemas) {
  const TYPE = { object: 'OBJECT', string: 'STRING', number: 'NUMBER', integer: 'INTEGER', boolean: 'BOOLEAN', array: 'ARRAY' };
  const conv = (node) => {
    if (!node || typeof node !== 'object') return node;
    const out = {};
    if (node.type) out.type = TYPE[node.type] || String(node.type).toUpperCase();
    if (node.description) out.description = node.description;
    if (node.enum) out.enum = node.enum;
    if (node.properties) {
      out.properties = {};
      for (const [k, v] of Object.entries(node.properties)) out.properties[k] = conv(v);
    }
    if (node.items) out.items = conv(node.items);
    if (Array.isArray(node.required) && node.required.length) out.required = node.required;
    return out;
  };

  return [{
    functionDeclarations: schemas.map((s) => {
      const d = { name: s.name, description: s.description };
      const params = conv(s.input_schema);
      // Gemini rejects a parameterless OBJECT with no properties — omit instead.
      if (params && params.properties && Object.keys(params.properties).length) d.parameters = params;
      return d;
    })
  }];
}

/**
 * Open a Live session.
 *
 * @param {object} o
 * @param {string}   o.systemInstruction
 * @param {Array}    o.toolSchemas      Anthropic-format schemas (converted here)
 * @param {Function} o.runTool          async (name, args) => result
 * @param {Function} o.onAudio          (Buffer pcm24k) => void
 * @param {Function} o.onText           (string) => void        transcripts
 * @param {Function} o.onEvent          (type, data) => void    'ready'|'tool'|'turn_complete'|'interrupted'|'error'
 * @returns {{ sendAudio(Buffer), sendText(string), close() }}
 */
function connect(o) {
  const key = getApiKey();
  if (!key) throw new Error('GEMINI_API_KEY not set');
  if (!hasWebSocket()) throw new Error('Node 22+ required for the global WebSocket client (node -v)');

  const ws = new WebSocket(`${HOST}${ENDPOINT}?key=${encodeURIComponent(key)}`);
  ws.binaryType = 'arraybuffer';

  let ready = false;
  const preflight = [];                 // queued until setupComplete
  const send = (obj) => {
    const raw = JSON.stringify(obj);
    if (ready && ws.readyState === 1) ws.send(raw);
    else preflight.push(raw);
  };

  ws.addEventListener('open', () => {
    ws.send(JSON.stringify({
      setup: {
        model: `models/${MODEL}`,
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } }
        },
        systemInstruction: { parts: [{ text: o.systemInstruction || '' }] },
        tools: o.toolSchemas && o.toolSchemas.length ? toGeminiTools(o.toolSchemas) : undefined,
        inputAudioTranscription: {},
        outputAudioTranscription: {}
      }
    }));
  });

  ws.addEventListener('message', async (ev) => {
    let msg;
    try {
      const text = typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8');
      msg = JSON.parse(text);
    } catch (e) { return; }

    if (msg.setupComplete) {
      ready = true;
      while (preflight.length && ws.readyState === 1) ws.send(preflight.shift());
      o.onEvent && o.onEvent('ready', { model: MODEL, voice: VOICE });
      return;
    }

    if (msg.toolCall && Array.isArray(msg.toolCall.functionCalls)) {
      // Live API does NOT auto-run tools, and execution is sequential — the
      // conversation is paused until we answer. Keep handlers fast.
      const responses = [];
      for (const call of msg.toolCall.functionCalls) {
        let result;
        try { result = await o.runTool(call.name, call.args || {}); }
        catch (e) { result = { error: e.message }; }
        o.onEvent && o.onEvent('tool', { name: call.name, args: call.args, result });
        responses.push({ id: call.id, name: call.name, response: { result } });
      }
      send({ toolResponse: { functionResponses: responses } });
      return;
    }

    const sc = msg.serverContent;
    if (!sc) return;

    if (sc.interrupted) { o.onEvent && o.onEvent('interrupted', {}); return; }

    if (sc.inputTranscription && sc.inputTranscription.text) {
      o.onText && o.onText(sc.inputTranscription.text, 'user');
    }
    if (sc.outputTranscription && sc.outputTranscription.text) {
      o.onText && o.onText(sc.outputTranscription.text, 'timmy');
    }

    if (sc.modelTurn && Array.isArray(sc.modelTurn.parts)) {
      for (const part of sc.modelTurn.parts) {
        if (part.inlineData && part.inlineData.data) {
          o.onAudio && o.onAudio(Buffer.from(part.inlineData.data, 'base64'));
        } else if (part.text) {
          o.onText && o.onText(part.text, 'timmy');
        }
      }
    }

    if (sc.turnComplete) o.onEvent && o.onEvent('turn_complete', {});
  });

  ws.addEventListener('error', () => o.onEvent && o.onEvent('error', { message: 'gemini socket error' }));
  ws.addEventListener('close', (e) =>
    o.onEvent && o.onEvent('closed', { code: e.code, reason: String(e.reason || '') }));

  return {
    sendAudio(pcm16k) {
      send({ realtimeInput: { mediaChunks: [{ mimeType: 'audio/pcm;rate=16000', data: Buffer.from(pcm16k).toString('base64') }] } });
    },
    sendText(text) {
      send({ clientContent: { turns: [{ role: 'user', parts: [{ text }] }], turnComplete: true } });
    },
    close() { try { ws.close(); } catch (e) {} }
  };
}

module.exports = { connect, toGeminiTools, isConfigured, hasWebSocket, keyShape, MODEL, VOICE };
