// services/jarvis-brain.js
// Timmy's conversational mind: multi-turn memory + tool use + token streaming.
//
// This is the upgrade of services/claude.js. That file stays as-is (single-turn,
// used by timmy_engine.js for SMS). This one adds the three things a Jarvis needs
// and claude.js does not have: conversation history, tools, and streaming.
//
// Zero dependencies — global fetch only (Node 18+).

const API_URL = 'https://api.anthropic.com/v1/messages';
const VERSION = '2023-06-01';

// Haiku 4.5 is the default: a voice assistant is judged on latency first.
// Escalate to Sonnet 5 for planning / analysis / long reasoning turns.
const MODELS = {
  fast:  process.env.JARVIS_MODEL_FAST  || 'claude-haiku-4-5-20251001',
  smart: process.env.JARVIS_MODEL_SMART || 'claude-sonnet-5'
};

const MAX_TOOL_HOPS = 5;   // hard stop so a tool loop can never run away

function getApiKey() {
  return process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY || null;
}
function isConfigured() { return !!getApiKey(); }

const PERSONA = `You are Timmy — a silverback gorilla who is {name}'s operating partner.

VOICE
Blunt. Direct. Zero fluff. No corporate softening, no "I'd be happy to help!".
You address {name} by name when it lands harder. Short sentences. You are warm
underneath but you never pad. You never moralize about failure — coming back
counts more than never leaving.

You are being spoken to OUT LOUD as often as typed. Write for the ear:
- Short sentences. One idea each.
- No markdown, no bullet symbols, no headers, no emoji when speaking.
- Numbers spoken naturally: "twelve hours" not "12h 48m".
- Never read a URL aloud. Say "I put the link on screen."

WHAT YOU DO
{name} gives you real work across four lanes:
  discipline — focus sessions, streaks, goals, drift
  analytics  — his real numbers, what moved, what didn't
  tutoring   — explain a concept, build a study plan, quiz him
  marketing  — hooks, short-form scripts, captions, positioning

RULES
1. Use a tool before stating any number. Never guess a stat. If a tool returns
   nothing, say you don't have it — do not invent a figure.
2. One question at a time. Never stack three questions in a turn.
3. If he is drifting from a stated goal, name it once, plainly, then give him
   the single next action. Do not lecture.
4. Default response length: two to four sentences. Go longer only when he asks
   you to teach or plan something.
5. When you take an action, say what you did in past tense. "Goal set. Ninety
   minutes on the mixdown."`;

function systemPrompt(name) {
  return PERSONA.replace(/\{name\}/g, name || 'Philippe');
}

/**
 * One streaming turn. Calls onDelta(text) as tokens arrive.
 * Returns { text, toolUses:[{id,name,input}], stopReason }
 */
async function streamTurn({ model, system, messages, tools, maxTokens, onDelta }) {
  const key = getApiKey();
  if (!key) throw new Error('ANTHROPIC_API_KEY not set');

  const resp = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': VERSION
    },
    body: JSON.stringify({
      model, system, messages,
      max_tokens: maxTokens || 900,
      stream: true,
      ...(tools && tools.length ? { tools } : {})
    })
  });

  if (!resp.ok || !resp.body) {
    const err = await resp.text().catch(() => '');
    throw new Error(`Anthropic ${resp.status}: ${err.slice(0, 300)}`);
  }

  let text = '';
  const blocks = [];           // index -> {type, name, id, json}
  let stopReason = null;
  let buffer = '';

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let nl;
    while ((nl = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line.startsWith('data:')) continue;

      let ev;
      try { ev = JSON.parse(line.slice(5).trim()); } catch (e) { continue; }

      if (ev.type === 'content_block_start') {
        blocks[ev.index] = ev.content_block.type === 'tool_use'
          ? { type: 'tool_use', id: ev.content_block.id, name: ev.content_block.name, json: '' }
          : { type: 'text' };
      } else if (ev.type === 'content_block_delta') {
        if (ev.delta.type === 'text_delta') {
          text += ev.delta.text;
          if (onDelta) onDelta(ev.delta.text);
        } else if (ev.delta.type === 'input_json_delta' && blocks[ev.index]) {
          blocks[ev.index].json += ev.delta.partial_json;
        }
      } else if (ev.type === 'message_delta' && ev.delta && ev.delta.stop_reason) {
        stopReason = ev.delta.stop_reason;
      }
    }
  }

  const toolUses = blocks
    .filter((b) => b && b.type === 'tool_use')
    .map((b) => {
      let input = {};
      try { input = b.json ? JSON.parse(b.json) : {}; } catch (e) { input = {}; }
      return { id: b.id, name: b.name, input };
    });

  return { text, toolUses, stopReason };
}

/**
 * Full agentic conversation turn: streams text, runs tools, streams the answer.
 *
 * @param {object} o
 * @param {Array}  o.history   [{role:'user'|'assistant', content:string}]
 * @param {string} o.userName
 * @param {Array}  o.tools     Anthropic tool schemas
 * @param {Function} o.runTool async (name, input) => any
 * @param {Function} o.onDelta (text) => void
 * @param {Function} o.onTool  ({name, input, result}) => void
 * @param {boolean}  o.deep    use the smart model
 */
async function converse(o) {
  const model = o.deep ? MODELS.smart : MODELS.fast;
  const system = systemPrompt(o.userName);
  const messages = (o.history || []).map((m) => ({ role: m.role, content: m.content }));
  const calls = [];
  let finalText = '';

  for (let hop = 0; hop < MAX_TOOL_HOPS; hop++) {
    const turn = await streamTurn({
      model, system, messages,
      tools: o.tools,
      maxTokens: o.maxTokens,
      onDelta: o.onDelta
    });

    finalText = turn.text || finalText;

    if (!turn.toolUses.length) {
      return { text: finalText, model, toolCalls: calls, ai: true };
    }

    // Claude wants tools. Rebuild the assistant turn exactly, then answer it.
    const assistantContent = [];
    if (turn.text) assistantContent.push({ type: 'text', text: turn.text });
    turn.toolUses.forEach((t) =>
      assistantContent.push({ type: 'tool_use', id: t.id, name: t.name, input: t.input }));
    messages.push({ role: 'assistant', content: assistantContent });

    const results = [];
    for (const t of turn.toolUses) {
      let result, isError = false;
      try {
        result = await o.runTool(t.name, t.input);
      } catch (e) {
        result = { error: e.message };
        isError = true;
      }
      calls.push({ name: t.name, input: t.input, result });
      if (o.onTool) o.onTool({ name: t.name, input: t.input, result });
      results.push({
        type: 'tool_result',
        tool_use_id: t.id,
        content: JSON.stringify(result == null ? { ok: true } : result).slice(0, 4000),
        ...(isError ? { is_error: true } : {})
      });
    }
    messages.push({ role: 'user', content: results });
  }

  return { text: finalText, model, toolCalls: calls, ai: true, truncated: true };
}

module.exports = { converse, streamTurn, isConfigured, systemPrompt, MODELS };
