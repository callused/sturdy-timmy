/* jarvis-live.js — full-duplex voice with Gemini Live, through our own server.
 *
 * THE TRAP THIS AVOIDS: MediaRecorder cannot do this job. It emits a compressed
 * container (WebM/Opus), and Live API wants RAW 16-bit PCM at 16 kHz. Feeding it
 * MediaRecorder output produces silence or noise with no error message. We capture
 * with an AudioWorklet, downsample, and convert to Int16 ourselves.
 *
 *   in   →  raw 16-bit PCM, 16 kHz, little-endian
 *   out  ←  raw 16-bit PCM, 24 kHz, little-endian   (16-bit AT 24 kHz)
 *
 * Playback runs through a real AnalyserNode, so the gorilla's glow is driven by
 * Timmy's actual output waveform — no word-boundary approximation.
 */
(function () {
  if (window.JarvisLive) return;

  const IN_RATE = 16000;
  const OUT_RATE = 24000;

  // Runs on the audio thread; just forwards frames.
  const WORKLET = `
    class Cap extends AudioWorkletProcessor {
      process(inputs) {
        const ch = inputs[0] && inputs[0][0];
        if (ch && ch.length) this.port.postMessage(ch.slice(0));
        return true;
      }
    }
    registerProcessor('cap', Cap);
  `;

  /** Float32 @ inRate → Int16 LE @ 16 kHz. Averaging window doubles as a crude low-pass. */
  function downsampleToInt16(f32, inRate) {
    const ratio = inRate / IN_RATE;
    const outLen = Math.floor(f32.length / ratio);
    const out = new Int16Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(f32.length, Math.floor((i + 1) * ratio));
      let sum = 0, n = 0;
      for (let j = start; j < end; j++) { sum += f32[j]; n++; }
      const v = n ? sum / n : 0;
      out[i] = Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
    }
    return out;
  }

  /** Int16 LE → Float32 [-1,1]. */
  function int16ToFloat32(buf) {
    const i16 = new Int16Array(buf.buffer || buf, buf.byteOffset || 0, (buf.byteLength || buf.length) / 2);
    const f32 = new Float32Array(i16.length);
    for (let i = 0; i < i16.length; i++) f32[i] = i16[i] / 32768;
    return f32;
  }

  function create(opts) {
    const o = opts || {};
    const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/jarvis/live';

    let ws = null, micCtx = null, outCtx = null, node = null, stream = null;
    let analyser = null, playHead = 0, sources = [], open = false;

    const emit = (ev, d) => o.on && o.on(ev, d || {});

    async function start() {
      if (open) return;

      // ── output chain first, so we can play the moment audio arrives
      outCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: OUT_RATE });
      analyser = outCtx.createAnalyser();
      analyser.fftSize = 512;
      analyser.connect(outCtx.destination);
      playHead = outCtx.currentTime;
      emit('analyser', { analyser, ctx: outCtx });

      // ── socket
      ws = new WebSocket(url);
      ws.binaryType = 'arraybuffer';

      ws.onmessage = (ev) => {
        if (typeof ev.data === 'string') {
          let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
          if (m.type === 'interrupted') stopPlayback();      // barge-in: drop queued audio
          emit(m.type, m);
          return;
        }
        playPCM(new Uint8Array(ev.data));
      };
      ws.onerror = () => emit('error', { message: 'live socket failed' });
      ws.onclose = () => { open = false; emit('closed', {}); teardownMic(); };

      await new Promise((res, rej) => {
        ws.onopen = res;
        setTimeout(() => rej(new Error('live socket timeout')), 8000);
      });

      // ── microphone
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      micCtx = new (window.AudioContext || window.webkitAudioContext)();
      const blob = new Blob([WORKLET], { type: 'application/javascript' });
      await micCtx.audioWorklet.addModule(URL.createObjectURL(blob));

      node = new AudioWorkletNode(micCtx, 'cap');
      node.port.onmessage = (e) => {
        if (!ws || ws.readyState !== 1) return;
        const pcm = downsampleToInt16(e.data, micCtx.sampleRate);
        ws.send(pcm.buffer);
      };
      micCtx.createMediaStreamSource(stream).connect(node);
      // Worklet must reach a destination to be pulled; a muted gain keeps it silent.
      const mute = micCtx.createGain();
      mute.gain.value = 0;
      node.connect(mute).connect(micCtx.destination);

      open = true;
      emit('open', { inRate: micCtx.sampleRate, sentAs: IN_RATE });
    }

    function playPCM(bytes) {
      if (!outCtx) return;
      const f32 = int16ToFloat32(bytes);
      if (!f32.length) return;
      const buffer = outCtx.createBuffer(1, f32.length, OUT_RATE);
      buffer.copyToChannel(f32, 0);

      const src = outCtx.createBufferSource();
      src.buffer = buffer;
      src.connect(analyser);
      playHead = Math.max(playHead, outCtx.currentTime + 0.02);   // small guard against underrun
      src.start(playHead);
      playHead += buffer.duration;
      sources.push(src);
      src.onended = () => { sources = sources.filter((s) => s !== src); };
      emit('speaking', { until: playHead });
    }

    function stopPlayback() {
      sources.forEach((s) => { try { s.stop(); } catch (e) {} });
      sources = [];
      if (outCtx) playHead = outCtx.currentTime;
    }

    function teardownMic() {
      try { if (node) node.disconnect(); } catch (e) {}
      try { if (stream) stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
      try { if (micCtx) micCtx.close(); } catch (e) {}
      node = null; stream = null; micCtx = null;
    }

    return {
      start,
      get isOpen() { return open; },
      get analyser() { return analyser; },
      sendText(text) { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'text', text })); },
      stop() {
        stopPlayback();
        teardownMic();
        if (ws && ws.readyState === 1) { try { ws.send(JSON.stringify({ type: 'bye' })); } catch (e) {} ws.close(); }
        if (outCtx) { try { outCtx.close(); } catch (e) {} outCtx = null; }
        open = false;
      }
    };
  }

  window.JarvisLive = { create, downsampleToInt16, int16ToFloat32, IN_RATE, OUT_RATE };
})();
