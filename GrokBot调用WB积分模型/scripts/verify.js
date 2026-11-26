#!/usr/bin/env node
/** 验证桥接服务：node verify.js [port] [key] [--call] */
const http = require('http');
const port = Number(process.argv[2] || 8788);
const key = process.argv[3] || '';
const doCall = process.argv.includes('--call');

function req(method, p, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: { ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}), ...(key ? { Authorization: 'Bearer ' + key } : {}), ...headers } }, (res) => {
      let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => resolve({ status: res.statusCode, body: b }));
    });
    r.on('error', reject); r.setTimeout(120000, () => r.destroy(new Error('timeout')));
    if (data) r.write(data); r.end();
  });
}

(async () => {
  try {
    const h = await req('GET', '/health');
    console.log('health:', h.status, h.body);
    if (h.status !== 200) { console.log('结论：桥接异常（若 401 则 Key 不匹配；若连不上则服务未启动）'); process.exit(1); }
    if (!doCall) { console.log('结论：服务在线。加 --call 可实测一次模型调用'); return; }
    const c = await req('POST', '/v1/chat/completions', { model: 'hy4flash-free', messages: [{ role: 'user', content: '只回复OK' }] });
    try {
      const o = JSON.parse(c.body);
      console.log('模型调用:', c.status, o.choices ? o.choices[0].message.content : c.body.slice(0, 200));
      console.log(o.choices && o.choices[0].message.content ? '结论：✅ 全链路可用' : '结论：⚠️ 返回异常，检查 CLI 登录态');
    } catch (e) { console.log('模型调用:', c.status, c.body.slice(0, 200), '\n结论：❌ 上游错误（多为登录态过期）'); }
  } catch (e) {
    console.log('连接失败:', e.message, '\n结论：❌ 桥接服务未启动');
    process.exit(1);
  }
})();
