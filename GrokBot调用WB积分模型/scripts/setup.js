#!/usr/bin/env node
/**
 * WB 桥接交互式安装向导
 * 用法：node setup.js
 * 依次询问：安装目录 / 账号标签 / 端口 / Key / 监听范围，然后生成全部文件并打印后续步骤。
 * 同一系统用户只能持有一个 CLI 登录（多账号需 WSL 或另建系统用户，见 references/pitfalls.md）。
 */
const readline = require('readline');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const SKILL_DIR = path.join(__dirname, '..');
const SERVER_SRC = path.join(SKILL_DIR, 'assets', 'server.js');
const IS_WIN = process.platform === 'win32';

function ask(rl, q, def) {
  return new Promise((r) => rl.question(q + (def ? ` [${def}]` : '') + ': ', (a) => r((a || def || '').trim())));
}

(async () => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log('=== WorkBuddy 模型桥接 安装向导 ===');
  console.log('说明：本向导部署一个把 WB 账号内置模型暴露为 OpenAI 兼容接口的本地服务。');
  console.log('前置要求：node 已安装；codebuddy CLI 将在向导结束后由你完成一次浏览器授权登录。\n');

  const dir = path.resolve(await ask(rl, '安装目录', path.join(os.homedir(), 'wb-model-bridge')));
  const label = await ask(rl, '账号标签（用于文件名与展示，如 A）', 'A');
  const port = await ask(rl, '端口', '8788');
  const key = await ask(rl, 'API Key（直接回车=自动生成）', '');
  const host = await ask(rl, '监听范围（1=仅本机 127.0.0.1，2=局域网 0.0.0.0）', '1');
  rl.close();

  const KEY = key || ('wbk-' + crypto.randomBytes(20).toString('hex'));
  const HOST = host.trim() === '2' ? '0.0.0.0' : '127.0.0.1';

  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(SERVER_SRC, path.join(dir, 'server.js'));

  // 生成启动脚本（按平台）
  if (IS_WIN) {
    const bat = `@echo off
chcp 65001 >nul
title WorkBuddy Model Bridge ${label} (port ${port})
cd /d "%~dp0"
set "NODE_OPTIONS="
set "CODEBUDDY_SESSION_ID="
set "BRIDGE_HOST=${HOST}"
set "BRIDGE_PORT=${port}"
set "BRIDGE_KEY=${KEY}"
"%USERPROFILE%\\.workbuddy\\binaries\\node\\versions\\22.22.2-6\\node.exe" "%~dp0server.js" 2>nul || node "%~dp0server.js"
echo.
echo Bridge ${label} stopped. Press any key to close.
pause >nul
`;
    fs.writeFileSync(path.join(dir, `start-bridge-${label}.bat`), bat);
  } else {
    const cmd = `#!/bin/bash
cd "$(dirname "$0")"
export BRIDGE_HOST=${HOST}
export BRIDGE_PORT=${port}
export BRIDGE_KEY=${KEY}
node server.js
`;
    const f = path.join(dir, `start-bridge-${label}.command`);
    fs.writeFileSync(f, cmd);
    fs.chmodSync(f, 0o755);
  }

  // 生成 bot 规则
  const base = HOST === '0.0.0.0' ? `http://<本机IP或127.0.0.1>:${port}/v1` : `http://127.0.0.1:${port}/v1`;
  const rule = `WB调用规则：做任务先调WB模型接口（${base}，Key ${KEY}），先免费hy4flash-free，1分钟未成功立即换其它模型，倍率由低到高、不超0.3x；答末标注所用模型名。`;

  const info = { dir, label, port, host: HOST, key: KEY, generatedAt: new Date().toISOString() };
  fs.writeFileSync(path.join(dir, `bridge-${label}-info.json`), JSON.stringify(info, null, 2));
  fs.writeFileSync(path.join(dir, `bot-rule-${label}.txt`), rule);

  console.log('\n=== 已生成 ===');
  console.log('目录       : ' + dir);
  console.log('启动脚本   : ' + (IS_WIN ? `start-bridge-${label}.bat` : `start-bridge-${label}.command`));
  console.log('端口/监听  : ' + port + ' / ' + HOST);
  console.log('API Key    : ' + KEY);
  console.log('\n=== 接下来 3 步（人工完成）===');
  console.log('1. 安装 CLI（已有可跳过）: npm install -g @tencent-ai/codebuddy-code');
  console.log('2. 登录 WB 账号【' + label + '】: 终端运行 codebuddy，选 "Log in via Chinese Site"，浏览器授权（注意：会占用本系统用户唯一的 CLI 登录位，若已登录其它账号会被顶掉）');
  console.log('3. 双击/运行启动脚本，然后验证:');
  console.log('   curl -s -H "Authorization: Bearer ' + KEY + '" http://127.0.0.1:' + port + '/health');
  console.log('\n=== 给 Bot 用的规则（已存 bot-rule-' + label + '.txt，可直接复制）===');
  console.log(rule);
})().catch((e) => { console.error('向导出错:', e.message); process.exit(1); });
