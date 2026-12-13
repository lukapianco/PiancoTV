/* ==========================================================================
   tools/tv-console.js — Console remoto do app RODANDO NA TV (só desenvolvimento)
   Node ≥ 22 (WebSocket nativo), sem dependências. NÃO vai para a TV.

   1) sdb -s <ip>:26101 shell 0 debug StrmJfTv01.StreamingTV   → "... port: NNNNN"
      (cada "debug" REINICIA o app e muda a porta)
   2) sdb -s <ip>:26101 forward tcp:NNNNN tcp:NNNNN
   3) TVPORT=NNNNN node tools/tv-console.js "<expressão JS>" ["<expr2>" ...]

   O Chromium 56 da TV não aceita awaitPromise: para código assíncrono grave o
   resultado em window.__r e leia depois com outra chamada.
   ========================================================================== */
'use strict';
const http = require('http');

function get(url) {
  return new Promise(function (res, rej) {
    http.get(url, function (r) {
      let d = '';
      r.on('data', function (c) { d += c; });
      r.on('end', function () { res(JSON.parse(d)); });
    }).on('error', rej);
  });
}

(async function () {
  const pages = await get('http://localhost:' + (process.env.TVPORT || '') + '/json');
  const ws = new WebSocket(pages[0].webSocketDebuggerUrl);
  let id = 0;
  const wait = {};
  const send = function (method, params) {
    return new Promise(function (r) { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method: method, params: params })); });
  };
  ws.onmessage = function (m) { const d = JSON.parse(m.data); if (wait[d.id]) { wait[d.id](d); delete wait[d.id]; } };
  await new Promise(function (r) { ws.onopen = r; });
  for (const expr of process.argv.slice(2)) {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    const v = r.result && r.result.result;
    console.log('>', expr.slice(0, 90), '\n  =', v ? (v.value !== undefined ? JSON.stringify(v.value) : v.description || v.type) : JSON.stringify(r.error || r));
  }
  ws.close();
})().catch(function (e) { console.error('FALHA', e.message); process.exit(1); });
