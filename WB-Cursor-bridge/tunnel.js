#!/usr/bin/env node
/**
 * WB Cursor Bridge — Cloudflare 快速隧道启动器（Windows / macOS 通用）
 * 作用：把本机桥接服务(默认 127.0.0.1:8788)映射成公网 HTTPS 地址，
 *      供 Cursor（其请求由官方服务器转发，访问不到私有网络）调用。
 *
 * 用法: node tunnel.js [桥接端口]
 * 依赖: cloudflared（找不到时会给出一行安装命令）
 * 产出: 公网 URL 打印在终端，同时写入同目录 tunnel-url.txt
 * 注意: 免费临时隧道每次重启域名都会变；隧道开启即桥接暴露公网，
 *      桥接必须带 BRIDGE_KEY（启动脚本已内置）。
 */

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = Number(process.argv[2] || process.env.BRIDGE_PORT || 8788);
const HERE = __dirname;

function findCloudflared() {
  if (process.env.CLOUDFLARED_PATH) return process.env.CLOUDFLARED_PATH;
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\cloudflared\\cloudflared.exe',
        'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe',
        path.join(os.homedir(), 'cloudflared.exe'),
      ]
    : [
        '/opt/homebrew/bin/cloudflared',
        '/usr/local/bin/cloudflared',
        '/usr/bin/cloudflared',
      ];
  for (const c of candidates) {
    try { if (fs.existsSync(c)) return c; } catch (_) {}
  }
  return 'cloudflared'; // 最后赌一把 PATH
}

const exe = findCloudflared();
const haveBrew = process.platform !== 'win32' && fs.existsSync('/opt/homebrew/bin/brew');
if (exe === 'cloudflared') {
  // PATH 里也未必有，先探测一下
  try {
    require('child_process').execSync('cloudflared --version', { stdio: 'pipe', timeout: 5000 });
  } catch (_) {
    console.error('[X] 未找到 cloudflared。请先安装（一行命令）：');
    if (process.platform === 'win32') {
      console.error('    winget install --id Cloudflare.cloudflared');
      console.error('    （或到 https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/ 下载 cloudflared-windows-amd64.exe，');
      console.error('     放到 C:\\Program Files\\cloudflared\\cloudflared.exe 或本目录后重跑）');
    } else {
      console.error(haveBrew ? '    brew install cloudflared' : '    先装 brew（https://brew.sh），再 brew install cloudflared');
    }
    process.exit(1);
  }
}

console.log('WB Cursor Bridge - Cloudflare Tunnel');
console.log('  本地目标  http://127.0.0.1:' + PORT);
console.log('  正在建立隧道（首次约 5-15 秒）...\n');

const child = spawn(exe, ['tunnel', '--url', 'http://127.0.0.1:' + PORT], { stdio: ['ignore', 'pipe', 'pipe'] });
let buf = '';
let announced = false;
const handle = (d) => {
  buf += d.toString();
  const m = buf.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
  if (m && !announced) {
    announced = true;
    const url = m[0];
    try { fs.writeFileSync(path.join(HERE, 'tunnel-url.txt'), url + '\n'); } catch (_) {}
    console.log('========================================================');
    console.log('  公网隧道已建立: ' + url);
    console.log('');
    console.log('  【填进 Cursor 的 Base URL】');
    console.log('  ' + url + '/v1');
    console.log('');
    console.log('  API Key 用桥接的 wbk- 开头 Key（见启动脚本/README）');
    console.log('  本地址已写入 ' + path.join(HERE, 'tunnel-url.txt'));
    console.log('  ⚠ 隧道开着 = 桥接暴露公网，务必保留 BRIDGE_KEY');
    console.log('  ⚠ 免费临时隧道重启后域名会变，需更新 Cursor 里的 Base URL');
    console.log('========================================================');
  }
};
child.stdout.on('data', handle);
child.stderr.on('data', handle);
child.on('error', (e) => { console.error('[X] 启动 cloudflared 失败: ' + e.message); process.exit(1); });
child.on('close', (code) => {
  console.log('\n隧道已停止 (exit ' + code + ')。');
  console.log('注意：域名已失效，下次启动域名会变，记得更新 Cursor Base URL。');
});
console.log('按 Ctrl+C 停止隧道。');
