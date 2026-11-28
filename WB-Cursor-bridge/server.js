#!/usr/bin/env node
/**
 * WorkBuddy Model Bridge
 * 把 WorkBuddy/CodeBuddy 账号下的内置模型（space-bunny / hy4flash-free / glm-5.3 ...）
 * 暴露成本机 OpenAI 兼容接口，供豆包、Grok bot 等其它 agent 调用。
 * 消耗的积分记在登录 CLI 的那个 WorkBuddy 账号上。
 */

const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');

const IS_WIN = process.platform === 'win32';
// 优先用运行本脚本的 node，保证跨平台（Windows 用 WB 自带 node，Mac 用 brew/系统 node）
const NODE_EXE = process.execPath;
const GIT_BASH = path.join(os.homedir(), '.workbuddy', 'binaries', 'PortableGit', 'bin', 'bash.exe');

// 定位 codebuddy CLI 入口：环境变量 > WB 自带 node 目录 > 各平台全局 npm 目录
function findCodebuddyEntry() {
  if (process.env.CBC_ENTRY) return process.env.CBC_ENTRY;
  const candidates = [
    path.join(os.homedir(), '.workbuddy', 'binaries', 'node', 'versions', '22.22.2-6', 'node_modules', '@tencent-ai', 'codebuddy-code', 'bin', 'codebuddy'),
    '/opt/homebrew/lib/node_modules/@tencent-ai/codebuddy-code/bin/codebuddy',
    '/usr/local/lib/node_modules/@tencent-ai/codebuddy-code/bin/codebuddy',
  ];
  for (const c of candidates) {
    try { if (require('fs').existsSync(c)) return c; } catch (_) {}
  }
  try {
    const g = require('child_process').execSync('npm root -g', { encoding: 'utf8' }).trim();
    const c = path.join(g, '@tencent-ai', 'codebuddy-code', 'bin', 'codebuddy');
    if (require('fs').existsSync(c)) return c;
  } catch (_) {}
  return candidates[0];
}
const CBC_ENTRY = findCodebuddyEntry();

const PORT = Number(process.env.BRIDGE_PORT || 8788);
const HOST = process.env.BRIDGE_HOST || '127.0.0.1';
const API_KEY = process.env.BRIDGE_KEY || '';
const DEFAULT_MODEL = process.env.BRIDGE_DEFAULT_MODEL || 'space-bunny';
const MAX_TIMEOUT = Number(process.env.BRIDGE_TIMEOUT_MS || 300000);
const MAX_CONCURRENCY = Number(process.env.BRIDGE_CONCURRENCY || 3);

const MODELS = [
  { id: 'space-bunny', desc: 'space bunny' },
  { id: 'hy4flash-free', desc: 'Hy4 flash (限时免费档)' },
  { id: 'hy4flash', desc: 'Hy4 flash' },
  { id: 'hy4std', desc: 'Hy4 标准' },
  { id: 'glm-5.4', desc: 'GLM-5.4' },
  { id: 'glm-5.3', desc: 'GLM-5.3' },
  { id: 'glm-5.3-flash', desc: 'GLM-5.3 flash' },
  { id: 'glm-5.2', desc: 'GLM-5.2' },
  { id: 'deepseek-v4-pro', desc: 'DeepSeek V4 Pro' },
  { id: 'deepseek-v4.1-flash', desc: 'DeepSeek V4.1 Flash' },
  { id: 'kimi-k3.1-pro', desc: 'Kimi K3.1 Pro' },
  { id: 'kimi-k3-1', desc: 'Kimi K3.1' },
  { id: 'kimi-k2.8-preview', desc: 'Kimi K2.8 preview' },
  { id: 'minimax-m3.1-flash', desc: 'MiniMax M3.1 Flash' },
  { id: 'step-5-preview', desc: 'Step 5 preview' },
  { id: 'mimo-v2.6-pro', desc: 'MiMo V2.6 Pro' },
  { id: 'fast-model', desc: '快速模式默认模型' },
  { id: 'balanced-model', desc: '均衡模式默认模型' },
  { id: 'deep-model', desc: '极致模式默认模型' },
];
const MODEL_IDS = MODELS.map((m) => m.id);

let running = 0;
const waiters = [];
async function acquire() {
  if (running < MAX_CONCURRENCY) { running++; return; }
  await new Promise((r) => waiters.push(r));
  running++;
}
function release() {
  running--;
  const next = waiters.shift();
  if (next) next();
}

const ENV_WHITELIST = [
  'PATH', 'PATHEXT', 'USERPROFILE', 'HOME', 'APPDATA', 'LOCALAPPDATA', 'USERNAME', 'USERDOMAIN',
  'TEMP', 'TMP', 'SystemRoot', 'windir', 'ComSpec', 'NUMBER_OF_PROCESSORS',
  'PROCESSOR_ARCHITECTURE', 'PROCESSOR_IDENTIFIER', 'OS', 'LANG', 'LC_ALL', 'HOMEDRIVE', 'HOMEPATH',
  'SYSTEMDRIVE', 'PROGRAMFILES', 'PROGRAMFILES(X86)', 'PROGRAMDATA', 'ALLUSERSPROFILE', 'PUBLIC',
];

function cleanEnv() {
  const env = {};
  for (const k of ENV_WHITELIST) if (process.env[k] !== undefined) env[k] = process.env[k];
  env.CODEBUDDY_SKIP_GIT_BASH_CHECK = '1';
  // 多账号：允许为每个实例指定独立的 CLI 配置目录（不同账号登录态互不干扰）
  if (process.env.CODEBUDDY_CONFIG_DIR) env.CODEBUDDY_CONFIG_DIR = process.env.CODEBUDDY_CONFIG_DIR;
  if (require('fs').existsSync(GIT_BASH)) env.CODEBUDDY_CODE_GIT_BASH_PATH = GIT_BASH;
  env.NO_COLOR = '1';
  return env;
}

function buildPrompt(messages) {
  const sys = [];
  const turns = [];
  for (const m of messages || []) {
    const text = typeof m.content === 'string'
      ? m.content
      : Array.isArray(m.content)
        ? m.content.map((c) => (typeof c === 'string' ? c : c.text || '')).join('')
        : '';
    if (!text) continue;
    if (m.role === 'system') sys.push(text);
    else if (m.role === 'assistant') turns.push('助手：' + text);
    else turns.push('用户：' + text);
  }
  const body = turns.length === 1 && turns[0].startsWith('用户：')
    ? turns[0].slice(3)
    : turns.join('\n\n');
  return sys.length ? '【系统指令】\n' + sys.join('\n\n') + '\n\n【对话】\n' + body : body;
}

function runCli(prompt, model, stream, onDelta) {
  return new Promise((resolve, reject) => {
    const args = [CBC_ENTRY, '-p', '--tools', '', '--model', model];
    if (stream) args.push('--output-format', 'stream-json', '--verbose', '--include-partial-messages');

    const fs = require('fs');
    const tmpFile = path.join(os.tmpdir(), 'wb-bridge-' + process.pid + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.txt');
    fs.writeFileSync(tmpFile, prompt, 'utf8');
    const inFd = fs.openSync(tmpFile, 'r');
    const child = spawn(NODE_EXE, args, { env: cleanEnv(), windowsHide: true, cwd: os.tmpdir(), stdio: [inFd, 'pipe', 'pipe'] });

    const cleanup = () => { try { fs.closeSync(inFd); } catch (_) {} try { fs.unlinkSync(tmpFile); } catch (_) {} };

    let out = '', err = '', buf = '', sawDelta = false;
    const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('timeout after ' + MAX_TIMEOUT + 'ms')); }, MAX_TIMEOUT);

    child.stdout.on('data', (d) => {
      const s = d.toString();
      out += s;
      if (!stream) return;
      buf += s;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line.startsWith('{')) continue;
        try {
          const ev = JSON.parse(line);
          const delta = ev && ev.type === 'stream_event' && ev.event && ev.event.delta;
          if (delta && delta.type === 'text_delta' && delta.text) { sawDelta = true; onDelta(delta.text); }
        } catch (_) {}
      }
    });
    child.stderr.on('data', (d) => { err += d.toString(); });
    child.on('error', (e) => { clearTimeout(timer); cleanup(); reject(e); });
    child.on('close', (code) => {
      clearTimeout(timer);
      cleanup();
      try {
        if (code !== 0 && !out.trim()) return reject(new Error('CLI exit ' + code + ': ' + err.slice(-500)));
        resolve(parseResult(out, err, stream, sawDelta));
      } catch (e) {
        reject(e);
      }
    });
  });
}

function parseResult(raw, err, stream, sawDelta) {
  const lines = raw.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('{'));
  let resultText = '';
  let usage = null;
  for (const line of lines) {
    try {
      const ev = JSON.parse(line);
      if (ev.type === 'result') {
        if (typeof ev.result === 'string') resultText = ev.result;
        if (ev.usage) usage = ev.usage;
      }
    } catch (_) {}
  }
  if (stream && sawDelta) return { text: '', usage, streamed: true };
  if (!resultText) {
    resultText = raw.split('\n').filter((l) => l && !l.startsWith('{') && !/Git Bash|Suppress this notice|To enable Git Bash/.test(l)).join('\n').trim();
    if (!resultText && err) resultText = '';
  }
  if (!resultText) throw new Error('empty model output. stderr: ' + err.slice(-400));
  return { text: resultText, usage, streamed: false };
}

function send(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + HOST + ':' + PORT);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' });
    return res.end();
  }

  if (API_KEY) {
    const auth = req.headers.authorization || '';
    if (auth !== 'Bearer ' + API_KEY) return send(res, 401, { error: { message: 'invalid api key', type: 'invalid_request_error' } });
  }

  if (req.method === 'GET' && (url.pathname === '/health' || url.pathname === '/')) {
    return send(res, 200, { status: 'ok', models: MODEL_IDS.length, running, default_model: DEFAULT_MODEL });
  }

  if (req.method === 'GET' && (url.pathname === '/v1/models' || url.pathname === '/models')) {
    return send(res, 200, { object: 'list', data: MODELS.map((m) => ({ id: m.id, object: 'model', created: 0, owned_by: 'workbuddy', description: m.desc })) });
  }

  if (req.method === 'POST' && (url.pathname === '/v1/chat/completions' || url.pathname === '/chat/completions')) {
    const chunks = [];
    req.on('data', (c) => { chunks.push(c); if (chunks.reduce((n, b) => n + b.length, 0) > 5e6) req.destroy(); });
    req.on('end', async () => {
      let payload;
      try { payload = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch (e) { return send(res, 400, { error: { message: 'invalid json body', type: 'invalid_request_error' } }); }

      const model = payload.model || DEFAULT_MODEL;
      if (!MODEL_IDS.includes(model)) {
        return send(res, 400, { error: { message: 'unknown model "' + model + '". available: ' + MODEL_IDS.join(', '), type: 'invalid_request_error' } });
      }
      const prompt = buildPrompt(payload.messages);
      if (!prompt.trim()) return send(res, 400, { error: { message: 'empty messages', type: 'invalid_request_error' } });

      const wantStream = !!payload.stream;
      const id = 'chatcmpl-' + Date.now().toString(36);
      const created = Math.floor(Date.now() / 1000);

      await acquire();
      try {
        if (wantStream) {
          res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'Access-Control-Allow-Origin': '*' });
          const chunk = (deltaObj, finish) => res.write('data: ' + JSON.stringify({ id, object: 'chat.completion.chunk', created, model, choices: [{ index: 0, delta: deltaObj, finish_reason: finish || null }] }) + '\n\n');
          chunk({ role: 'assistant', content: '' });
          let sentAny = false;
          const result = await runCli(prompt, model, true, (t) => { sentAny = true; chunk({ content: t }); });
          if (!sentAny && result.text) chunk({ content: result.text });
          chunk({}, 'stop');
          res.write('data: [DONE]\n\n');
          return res.end();
        }
        const result = await runCli(prompt, model, false, () => {});
        const pt = Math.ceil(prompt.length / 2);
        const ct = Math.ceil(result.text.length / 2);
        return send(res, 200, {
          id, object: 'chat.completion', created, model,
          choices: [{ index: 0, message: { role: 'assistant', content: result.text }, finish_reason: 'stop' }],
          usage: { prompt_tokens: pt, completion_tokens: ct, total_tokens: pt + ct },
        });
      } catch (e) {
        if (wantStream && res.headersSent) { res.write('data: ' + JSON.stringify({ error: { message: String(e.message || e) } }) + '\n\n'); return res.end(); }
        return send(res, 502, { error: { message: String(e.message || e), type: 'upstream_error' } });
      } finally {
        release();
      }
    });
    return;
  }

  send(res, 404, { error: { message: 'not found. use POST /v1/chat/completions', type: 'invalid_request_error' } });
});

server.listen(PORT, HOST, () => {
  console.log('WorkBuddy Model Bridge');
  console.log('  Endpoint  http://' + HOST + ':' + PORT + '/v1');
  console.log('  Models    ' + MODEL_IDS.length + ' (default: ' + DEFAULT_MODEL + ')');
  console.log('  Key       ' + (API_KEY ? 'enabled' : 'disabled (local only)'));
  console.log('  Node      ' + NODE_EXE);
  console.log('  Press Ctrl+C to stop');
});
