# GrokBot调用WB积分模型（wb-bridge-setup）

把 WorkBuddy（WB）账号内置模型（space-bunny、hy4flash-free、glm-5.3 等）暴露为本机/局域网的
OpenAI 兼容接口，供 Grok bot、豆包等外部 agent 调用。**消耗的是登录 CLI 的 WB 账号积分**，
无需到各模型厂商开户订阅。

## 目录结构

```
GrokBot调用WB积分模型/
├── SKILL.md              # WorkBuddy Skill 主文件（触发条件 + 安装工作流 + 硬约束）
├── assets/server.js      # 桥接服务本体（跨平台 Node，实测版）
├── scripts/setup.js      # 交互式安装向导（询问目录/标签/端口/Key/监听，生成全部文件与 bot 规则）
├── scripts/verify.js     # 验证脚本：health 检查 + 真实模型调用
├── references/pitfalls.md# 16 条实测踩坑记录（排错/改码前必读）
└── docs/                 # 使用与运维文档
    ├── README.md         # 桥接使用说明（配置表、模型清单、接口）
    ├── MULTI-ACCOUNT.md  # 多账号/跨机容灾（含"一个系统用户只能一个 CLI 登录"实验结论）
    ├── BOT-RULE.md       # 给 bot 的调用规则（精简版/极简版/倍率对照）
    └── MAC-SETUP.md      # Mac 侧安装指南
```

## 快速上手（三步）

1. 装 CLI：`npm install -g @tencent-ai/codebuddy-code`
2. 登录 WB 账号：终端运行 `codebuddy` → 选 `Log in via Chinese Site` → 浏览器授权
3. 运行向导并启动：
   ```bash
   node scripts/setup.js        # 按提示填写，生成启动脚本和 bot 规则
   # 双击生成的 start-bridge-<label>.bat（Win）或 start-bridge-<label>.command（Mac）
   node scripts/verify.js <port> <key> --call   # 验证
   ```

## 给 bot 的配置

| 配置项 | 值 |
|---|---|
| 接口类型 | OpenAI 兼容（Chat Completions） |
| Base URL | `http://127.0.0.1:<端口>/v1`（向导生成时确定端口） |
| API Key | 向导生成或自定义 |
| 模型 | hy4flash-free（免费）/ space-bunny / glm-5.3-flash / deepseek-v4.1-flash 等，倍率不超 0.3x |

## 核心结论（重要）

- **一个系统用户会话只能持有一个 CLI 登录**（实测：`CODEBUDDY_CONFIG_DIR`/`CODEBUDDY_HOME`
  均无法隔离凭证）。同机多账号需 WSL / Docker / 另建系统用户。
- 遇"离线"按序排查：health 不通→服务没跑；401→Key 错；Authentication required→登录态过期；
  全正常才是账号问题。详见 `references/pitfalls.md`。

## 适用环境

Windows 10/11、macOS。依赖：node ≥18、`@tencent-ai/codebuddy-code` CLI、有效 WB 账号。
