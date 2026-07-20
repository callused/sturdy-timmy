// services/ws-server.js
// A minimal RFC 6455 WebSocket *server* using only Node built-ins.
//
// WHY NOT `ws`: Node 22 ships a global WebSocket *client*, but no server. The
// obvious move is `npm i ws` — except an unlisted dependency (`@anthropic-ai/sdk`
// required by routes/timmy.js) is exactly what crashed this server at boot and
// pinned production to a three-week-old build. dev-server.js stays dependency-free
// on purpose. Server framing is ~120 lines; that's cheaper than that outage was.
//
//   attach(httpServer, '/api/jarvis/live', (sock, req) => { ... })
//
// sock: { send(data), close(), on('message'|'close', fn), readyState }

const crypto = require('crypto');
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

const OP = { CONT: 0x0, TEXT: 0x1, BIN: 0x2, CLOSE: 0x8, PING: 0x9, PONG: 0xa };

/** Build an unmasked server->client frame. */
function frame(opcode, payload) {
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  header[0] = 0x80 | opcode;              // FIN + opcode
  return Buffer.concat([header, payload]);
}

function makeSocket(raw) {
  const handlers = { message: [], close: [], error: [] };
  let closed = false;
  let buf = Buffer.alloc(0);
  let fragOp = null;
  let fragParts = [];

  const emit = (ev, ...a) => handlers[ev].forEach((f) => { try { f(...a); } catch (e) { console.error('[ws]', e.message); } });

  const api = {
    get readyState() { return closed ? 3 : 1; },
    on(ev, fn) { if (handlers[ev]) handlers[ev].push(fn); return api; },
    send(data) {
      if (closed) return false;
      const isBin = Buffer.isBuffer(data) || data instanceof Uint8Array;
      const payload = isBin ? Buffer.from(data) : Buffer.from(String(data), 'utf8');
      try { raw.write(frame(isBin ? OP.BIN : OP.TEXT, payload)); return true; }
      catch (e) { return false; }
    },
    close(code = 1000) {
      if (closed) return;
      closed = true;
      const p = Buffer.alloc(2); p.writeUInt16BE(code, 0);
      try { raw.write(frame(OP.CLOSE, p)); } catch (e) {}
      try { raw.end(); } catch (e) {}
      emit('close');
    }
  };

  raw.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);

    for (;;) {
      if (buf.length < 2) return;
      const fin = (buf[0] & 0x80) !== 0;
      const opcode = buf[0] & 0x0f;
      const masked = (buf[1] & 0x80) !== 0;
      let len = buf[1] & 0x7f;
      let off = 2;

      if (len === 126) {
        if (buf.length < off + 2) return;
        len = buf.readUInt16BE(off); off += 2;
      } else if (len === 127) {
        if (buf.length < off + 8) return;
        const big = buf.readBigUInt64BE(off);
        if (big > 8n * 1024n * 1024n) return api.close(1009);   // 8 MB sanity cap
        len = Number(big); off += 8;
      }

      // Every client frame must be masked (RFC 6455 §5.1).
      if (!masked) return api.close(1002);
      if (buf.length < off + 4) return;
      const mask = buf.slice(off, off + 4); off += 4;
      if (buf.length < off + len) return;

      const payload = Buffer.allocUnsafe(len);
      for (let i = 0; i < len; i++) payload[i] = buf[off + i] ^ mask[i & 3];
      buf = buf.slice(off + len);

      if (opcode === OP.CLOSE) return api.close(1000);
      if (opcode === OP.PING) { try { raw.write(frame(OP.PONG, payload)); } catch (e) {} continue; }
      if (opcode === OP.PONG) continue;

      if (opcode === OP.CONT) {
        fragParts.push(payload);
        if (!fin) continue;
        const full = Buffer.concat(fragParts);
        const op = fragOp; fragOp = null; fragParts = [];
        emit('message', op === OP.TEXT ? full.toString('utf8') : full, op === OP.BIN);
        continue;
      }

      if (!fin) { fragOp = opcode; fragParts = [payload]; continue; }
      emit('message', opcode === OP.TEXT ? payload.toString('utf8') : payload, opcode === OP.BIN);
    }
  });

  raw.on('close', () => { if (!closed) { closed = true; emit('close'); } });
  raw.on('error', (e) => { emit('error', e); if (!closed) { closed = true; emit('close'); } });

  return api;
}

/**
 * Attach a WebSocket endpoint to an existing http.Server.
 * @param {import('http').Server} server
 * @param {string} path
 * @param {(sock, req) => void} onConnection
 */
function attach(server, path, onConnection) {
  server.on('upgrade', (req, socket) => {
    const url = (req.url || '').split('?')[0];
    if (url !== path) return;                       // let other handlers have it

    const key = req.headers['sec-websocket-key'];
    if (!key || req.headers.upgrade !== 'websocket') {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      return socket.destroy();
    }

    const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
    );
    socket.setNoDelay(true);
    onConnection(makeSocket(socket), req);
  });
}

module.exports = { attach, frame, OP, makeSocket };
