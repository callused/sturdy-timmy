// services/jarvis-live.test.js — run: node services/jarvis-live.test.js
//
// Audio bugs are SILENT. Wrong sample rate, wrong bit depth or wrong endianness
// produce noise or nothing at all, with no exception to catch. These assertions
// are the only thing standing between a working voice agent and an evening spent
// wondering why Timmy sounds like a modem.

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { toGeminiTools } = require('./gemini-live');
const wss = require('./ws-server');
const { SCHEMAS } = require('./jarvis-skills');

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
};

// Load the browser module into a sandbox so we can test the real audio maths.
const sandbox = { window: {}, location: { protocol: 'http:', host: 'x' }, navigator: {}, Blob: class {}, URL: {} };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'jarvis-live.js'), 'utf8'), sandbox);
const JL = sandbox.window.JarvisLive;

console.log('\nJARVIS LIVE — audio pipeline + wire formats\n');

// 1 ─ the three numbers that break silently
console.log('1: sample rates match the Live API spec');
ok('input is 16 kHz', JL.IN_RATE === 16000, JL.IN_RATE);
ok('output is 24 kHz', JL.OUT_RATE === 24000, JL.OUT_RATE);

// 2 ─ downsampling
console.log('\n2: downsample 48 kHz → 16 kHz as Int16');
{
  const f32 = new Float32Array(4800);                 // 0.1 s at 48 kHz
  for (let i = 0; i < f32.length; i++) f32[i] = Math.sin((2 * Math.PI * 440 * i) / 48000);
  const out = JL.downsampleToInt16(f32, 48000);
  ok('length is exactly one third', out.length === 1600, out.length);
  ok('returns Int16Array (2 bytes/sample)', out.BYTES_PER_ELEMENT === 2, out.BYTES_PER_ELEMENT);
  ok('stays inside 16-bit range', out.every((v) => v >= -32768 && v <= 32767));
  ok('carries real signal, not silence', out.some((v) => Math.abs(v) > 1000));

  const dc = JL.downsampleToInt16(new Float32Array(480).fill(1.0), 48000);
  ok('full scale maps to 32767, never wraps', dc[10] === 32767, dc[10]);
  const neg = JL.downsampleToInt16(new Float32Array(480).fill(-1.0), 48000);
  ok('negative full scale clamps cleanly', neg[10] === -32767 || neg[10] === -32768, neg[10]);
  ok('silence stays silent', JL.downsampleToInt16(new Float32Array(480), 48000).every((v) => v === 0));

  const r44 = JL.downsampleToInt16(new Float32Array(4410), 44100);
  ok('handles 44.1 kHz hardware too', r44.length === 1600, r44.length);
}

// 3 ─ round trip
console.log('\n3: Int16 → Float32 round trip survives');
{
  const src = new Float32Array(960);
  for (let i = 0; i < src.length; i++) src[i] = Math.sin(i / 8) * 0.75;
  const i16 = JL.downsampleToInt16(src, 48000);
  const back = JL.int16ToFloat32(Buffer.from(i16.buffer));
  ok('sample count preserved', back.length === i16.length, [back.length, i16.length]);
  let worst = 0;
  for (let i = 0; i < back.length; i++) worst = Math.max(worst, Math.abs(back[i] - i16[i] / 32768));
  ok('quantisation error under 1e-4', worst < 1e-4, worst);
}

// 4 ─ endianness
console.log('\n4: little-endian on the wire');
{
  const i16 = new Int16Array([0x0102]);
  const bytes = new Uint8Array(i16.buffer);
  ok('platform is little-endian as the API requires', bytes[0] === 0x02 && bytes[1] === 0x01, [...bytes]);
}

// 5 ─ tool schema conversion
console.log('\n5: Anthropic tools → Gemini functionDeclarations');
{
  const tools = toGeminiTools(SCHEMAS);
  ok('single tools entry', tools.length === 1 && !!tools[0].functionDeclarations, tools.length);
  const decls = tools[0].functionDeclarations;
  ok('every tool survives conversion', decls.length === SCHEMAS.length, [decls.length, SCHEMAS.length]);
  ok('names preserved', decls.every((d, i) => d.name === SCHEMAS[i].name));
  ok('descriptions preserved', decls.every((d) => typeof d.description === 'string' && d.description.length));

  const goal = decls.find((d) => d.name === 'set_daily_goal');
  ok('types uppercased for Gemini', goal.parameters.type === 'OBJECT', goal.parameters.type);
  ok('nested property types uppercased', goal.parameters.properties.goal.type === 'STRING', goal.parameters.properties.goal);
  ok('required list carried over', goal.parameters.required.includes('goal'), goal.parameters.required);

  const enumTool = decls.find((d) => d.name === 'save_note');
  ok('enum values preserved', enumTool.parameters.properties.lane.enum.includes('marketing'), enumTool.parameters.properties.lane);

  const noArgs = decls.find((d) => d.name === 'get_focus_status');
  ok('parameterless tool omits empty params (Gemini rejects them)', noArgs.parameters === undefined, noArgs);
}

// 6 ─ websocket framing
console.log('\n6: RFC 6455 framing');
{
  const small = wss.frame(wss.OP.TEXT, Buffer.from('hi'));
  ok('FIN + text opcode', small[0] === 0x81, small[0].toString(16));
  ok('short length inline, server frame unmasked', small[1] === 2, small[1]);

  const mid = wss.frame(wss.OP.BIN, Buffer.alloc(300));
  ok('126 marker for medium payloads', mid[1] === 126, mid[1]);
  ok('16-bit length written big-endian', mid.readUInt16BE(2) === 300, mid.readUInt16BE(2));

  const big = wss.frame(wss.OP.BIN, Buffer.alloc(70000));
  ok('127 marker for large payloads', big[1] === 127, big[1]);
  ok('64-bit length written', Number(big.readBigUInt64BE(2)) === 70000);

  // decode a masked client frame through the real parser
  const payload = Buffer.from('ping-from-client');
  const mask = Buffer.from([0xa1, 0xb2, 0xc3, 0xd4]);
  const masked = Buffer.alloc(payload.length);
  for (let i = 0; i < payload.length; i++) masked[i] = payload[i] ^ mask[i & 3];
  const clientFrame = Buffer.concat([Buffer.from([0x81, 0x80 | payload.length]), mask, masked]);

  const { EventEmitter } = require('events');
  const raw = new EventEmitter();
  raw.write = () => {}; raw.end = () => {};
  const sock = wss.makeSocket(raw);
  let got = null;
  sock.on('message', (d) => { got = d; });
  raw.emit('data', clientFrame);
  ok('unmasks a client frame correctly', got === 'ping-from-client', got);

  // split across TCP chunks — the case that breaks naive parsers
  const raw2 = new EventEmitter(); raw2.write = () => {}; raw2.end = () => {};
  const sock2 = wss.makeSocket(raw2);
  let got2 = null;
  sock2.on('message', (d) => { got2 = d; });
  raw2.emit('data', clientFrame.slice(0, 5));
  ok('waits for an incomplete frame', got2 === null, got2);
  raw2.emit('data', clientFrame.slice(5));
  ok('reassembles across chunk boundaries', got2 === 'ping-from-client', got2);
}

console.log('\n' + '─'.repeat(56));
console.log(fail === 0
  ? `ALL ${pass} LIVE-AUDIO ASSERTIONS PASSED — formats match the spec.`
  : `${fail} FAILED / ${pass} passed`);
console.log('─'.repeat(56) + '\n');
process.exit(fail ? 1 : 0);
