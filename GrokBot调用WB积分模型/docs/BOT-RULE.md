# Bot 调用规则（精简版，每个新会话发一次）

## 完整精简版（约130字，接口+Key齐全，推荐）

```text
WB调用规则：做任务先调WB模型接口（http://127.0.0.1:8788/v1，Key wbk-c1d22706abba15b847f3672568cb50ce80caa1b4），先免费hy4flash-free，1分钟未成功立即换其它模型，倍率由低到高、不超0.3x；答末标注所用模型名。
```

## 极简版（约60字，仅当bot已记住接口和Key时用）

```text
WB调用规则：任务先调WB模型，先免费的hy4flash-free，1分钟未成功马上换其它模型，倍率由低到高不超0.3x；答末标注模型名。
```

## 每次任务

直接派活即可（规则已记住时）；新会话先发一次上面的精简版。

## 模型倍率对照（维护参考）

| 模型 ID | 倍率 |
|---|---|
| hy4flash-free | 0.00x |
| space-bunny / glm-5.3-flash / minimax-m3.1-flash | 0.08x |
| deepseek-v4.1-flash | 0.11x |
| mimo-v2.6-pro | 0.13x |
| hy4std | 0.29x |
| （step-5-preview 0.33x 及以上） | 禁止 |

## 前置条件

- 桥接服务在跑：`start-bridge.bat`（Win）／`start-bridge-mac.command`（Mac），关窗口即停服。
- 返回 401 → Key 不匹配；返回 502/timeout → 模型侧问题，可换模型重试。
- bot 的"记住规则"只在本对话有效，新开对话要重发精简版。
