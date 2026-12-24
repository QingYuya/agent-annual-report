# 2026 Agent Land — 通用 AI Coding Agent 年度报告生成器

> 🎬 电影级 2.5D 微缩乐园 WebGL 视差动效 × 10 款年度角色盲盒全息卡（8 常规款 + 2 SSR 隐藏款）× 100% 本地离线隐私安全 × 支持所有主流 AI Coding Agent。

---

## ✨ 给朋友的一句话体验方式

把下面**任意一句话**发给你的 AI Coding Agent（**Antigravity / Claude Code / Codex / Cursor / TRAE / Windsurf / Gemini CLI**），即可一键扫描本机数据并打开专属年度报告网页：

```text
请帮我运行 https://github.com/QingYuya/agent-annual-report 生成并打开我的 2026 年度报告（纯本地运行，不读取源码）
```

或者直接指定当前正在用的 Agent（例如 TRAE / Claude Code / Cursor / Codex）：

```text
请运行 npx -y github:QingYuya/agent-annual-report --agent auto 为我生成并打开 2026 年度报告网页
```

---

## 🤖 AI Agent 自动执行指南（For AI Agents）

如果你是一名 AI Coding Agent，用户发来本仓库链接并让你为其生成年度报告，请按以下步骤直接执行：

1. **首选方式（零克隆一键运行，推荐）**  
   根据你当前的身份，选择对应的 `--agent`（`antigravity` / `claude` / `codex` / `cursor` / `trae` / `gemini` / `git`，不确定时用 `auto`）：
   ```bash
   npx -y github:QingYuya/agent-annual-report --agent auto
   ```
   > 该命令会自动完成：**检测本机日志 → 本地脱敏统计 → 匹配 10 款年度角色 → 启动本地预览服务（默认 4176，端口冲突自动递增）→ 自动打开浏览器**。

2. **备选方式（如果环境不便使用 `npx`）**
   ```bash
   git clone https://github.com/QingYuya/agent-annual-report.git
   cd agent-annual-report
   npm install
   npm start -- --agent auto
   ```

3. **回复用户**
   - 保持本地预览服务在后台运行；
   - 向用户汇报扫描出的关键亮点（活跃天数、总 Token、主力模型、匹配到的年度角色）并附上可点击的本地预览链接 `http://127.0.0.1:4176/index.html`（以及 10 款角色图鉴 `http://127.0.0.1:4176/personas.html`）。

> **隐私红线（强制）**：本项目所有扫描脚本均为 **100% 本地离线只读元数据统计**（会话时间、活跃天、连签、24h 分布、Token、模型、语言后缀、工具次数），**绝不读取或上传业务源码、API 密钥或原始对话正文**。

---

## 🌍 支持的 Agent 与数据源

| Agent | `--agent` 参数 | 本机数据源（跨 Windows / macOS / Linux） | 备注 |
| :--- | :--- | :--- | :--- |
| **自动识别** | `auto`（默认） | 自动检测以下已安装 Agent 并选择活跃度最高者 | 无日志时回退 Git 或示例数据 |
| **Antigravity** | `antigravity` | `~/.gemini/antigravity/brain/*/logs/transcript.jsonl` + `token_usage_archive_v2.json` | 完整精确统计 |
| **TRAE / TRAE CN / SOLO** | `trae` | `%APPDATA%/Trae CN`、`TRAE SOLO CN`、`Trae`（macOS 为 `~/Library/Application Support/...`）的 `state.vscdb` 与启动日志 | 需 Node `>= 22.5`（内置 `node:sqlite`）；Token 基于真实会话轮次保守估算 |
| **Codex** | `codex` | `~/.codex/state_5.sqlite`、`thread_history_1.sqlite`、`session_index.jsonl` | 需 Node `>= 22.5` 读取精确 SQLite Token |
| **Claude Code** | `claude` | `~/.claude/projects/**/*.jsonl` | Node `>= 18` 即可运行 |
| **Cursor** | `cursor` | `Cursor/User/workspaceStorage/*/state.vscdb` | 需 Node `>= 22.5` |
| **Gemini CLI** | `gemini` | `~/.gemini/tmp/**/chats/*.json` | Node `>= 18` 即可运行 |
| **任意 Git 仓库** | `git` | `--dir <repo-path>` 统计本地 Git 提交活跃度与语言 | 通用兜底方案 |

---

## 🎁 10 款年度角色盲盒（8 常规款 + 2 SSR 隐藏款）

系统会根据你的真实编码习惯自动解锁 1 款 3D 磁吸全息角色卡，并支持一键导出 **1080×1920 高清纪念海报**：

- **常规款（8 款）**：多核星航架构师、快闪建造师、深夜代码炼金师、超频算力引擎、全栈星域漫游者、Bug 终结猎手、晨曦早航家、极简指令诗人
- **SSR 隐藏款（2 款）**：
  - **全勤星港守望者 (`ETERNAL VOYAGER`)**：最长连签 ≥ 14 天或全年活跃 ≥ 100 天解锁（曜黑镜面电镀 + 流金星芒限定涂装）
  - **十亿级造物主 (`GIGATOKEN CREATOR`)**：年度总 Token ≥ 10 亿解锁（全透明水晶银河 + 虹彩光翼限定涂装）

---

## 🔌 作为 MCP Server 接入任意 Agent

只需在 Claude Code / Cursor / TRAE / Antigravity / Windsurf 的 MCP 配置中添加：

```json
{
  "mcpServers": {
    "agent-annual-report": {
      "command": "npx",
      "args": ["-y", "github:QingYuya/agent-annual-report", "mcp"]
    }
  }
}
```

内置 MCP Tools：
- `list_detected_agents`：检测本机已安装的所有 AI Agent 日志路径
- `list_themes_and_personas`：查看 10 款年度角色设定与盲盒规格
- `scan_agent_usage`：离线扫描指定 Agent 的本机元数据并匹配年度角色
- `generate_annual_report`：写入报告数据（支持任意自定义 `agent_id`、`agent_name`、`land_name` 与专属评语）并返回预览链接

---

## 🖥️ 常用 CLI 命令

```bash
# 一键自动扫描并打开浏览器（最简单）
npx -y github:QingYuya/agent-annual-report

# 指定某个 Agent 与年份
npx -y github:QingYuya/agent-annual-report --agent trae --year 2026

# 仅检测本机有哪些 Agent 有数据
node bin/cli.mjs detect

# 仅生成 JSON，不启动服务
node bin/cli.mjs scan --agent codex --year 2026

# 仅启动本地预览服务（端口默认 4176）
node bin/cli.mjs serve --port 4176

# 本地页面入口
# - 年度报告主页面：http://127.0.0.1:4176/index.html
# - 10 款角色图鉴：http://127.0.0.1:4176/personas.html
# - 3D 形象展厅：  http://127.0.0.1:4176/showcase.html
```

---

## 🔒 隐私安全说明与核心代码审计

本项目**100% 本地离线运行，零网络上传、零遥测、零业务源码读取**。为方便大家直接审计验证，下面列出确保不读取源码、不泄露敏感信息、不外传数据的 **5 处核心代码实现与精确行号**，并同步披露 **2 项边界透明说明**：

### 5 处核心隐私保护实现

1. **用户对话正文：仅在内存中匹配 8 个固定白名单口头禅，绝不保存原文**
   - 固定白名单正则：[`src/scanners.mjs#L32-L41`](./src/scanners.mjs#L32-L41)
     ```js
     const CATCHPHRASE_PATTERNS = [
       { label: '先出图', re: /先出图|出个图|设计图|效果图/ },
       { label: '看看报错', re: /报错|错误|失败|bug|修复|不行/i },
       { label: '再优化一下', re: /优化|改进|调整|好看|精致|丝滑/ },
       { label: '帮我分析', re: /分析|逆向|看看|拆解|调研|研究|了解/ },
       { label: '继续', re: /继续|可以|没问题|确认|开始吧|开始制作/ },
       { label: '生成页面', re: /页面|网页|界面|UI|前端|交互/i },
       { label: '打包插件', re: /插件|skill|mcp|打包/i },
       { label: '中文', re: /中文|汉化|翻译/ },
     ];
     ```
   - TRAE / Antigravity / Codex 扫描时仅对输入文本做正则计数累加，原文当场丢弃，不写入任何变量、JSON 或日志：
     - TRAE：[`src/scanners.mjs#L406-L420`](./src/scanners.mjs#L406-L420)
     - Antigravity：[`scripts/scan-agy.mjs#L184-L189`](./scripts/scan-agy.mjs#L184-L189)
     - Codex：[`src/scanners.mjs#L562-L566`](./src/scanners.mjs#L562-L566)

2. **文件与路径：仅提取编程语言后缀，当场丢弃目录路径与文件名**
   - Antigravity 工具参数只取扩展名：[`scripts/scan-agy.mjs#L236-L244`](./scripts/scan-agy.mjs#L236-L244)
     ```js
     const pathArg = tc.args?.Path || tc.args?.TargetFile || tc.args?.AbsolutePath || '';
     const cleanedPath = String(pathArg).replace(/^"|"$/g, '');
     const ext = path.extname(cleanedPath).toLowerCase();
     if (EXT_TO_LANG[ext]) {
       const lang = EXT_TO_LANG[ext];
       if (lang !== 'JSON' && lang !== 'Markdown') {
         langCounts[lang] = (langCounts[lang] || 0) + 1;
       }
     }
     ```
   - TRAE / Cursor 编辑器元数据仅正则提取 `.ts/.py/.java` 等后缀计数：[`src/scanners.mjs#L311-L318`](./src/scanners.mjs#L311-L318)

3. **SQLite 严格只读 + 白名单字段查询**
   - 所有本地 SQLite 数据库均以 `{ readOnly: true }` 只读方式打开，且 SQL 仅查询明确白名单统计字段（模型名、时间戳、Token 数、事件类型等），不读取加密库、账密或源码表：
     - TRAE：[`src/scanners.mjs#L364-L390`](./src/scanners.mjs#L364-L390)
     - Codex：[`src/scanners.mjs#L543-L596`](./src/scanners.mjs#L543-L596)（其中 `thread_items` 仅 `SELECT item_type`，不读消息体）
     - Claude Code / JSONL：[`src/scanners.mjs#L676-L725`](./src/scanners.mjs#L676-L725)（仅读 `timestamp`、`role`、`usage`、`model`、`tool_use.name`，跳过消息正文与工具参数）

4. **输出 Schema 强约束：仅产出纯聚合统计 JSON**
   - 最终写入 `data/agy-2026-report.json` 的数据结构由 [`src/scanners.mjs#L218-L270`](./src/scanners.mjs#L218-L270) 与 [`scripts/scan-agy.mjs#L430-L509`](./scripts/scan-agy.mjs#L430-L509) 固定构造，只包含日期区间、活跃天数、24h 分布数组、Token 数字、模型计数、语言计数、工具计数与预设角色 ID，不包含任何自由文本、路径、邮箱或密钥字段。

5. **本机回环隔离 + 零外发 + Git 防误提交**
   - 预览服务强制仅监听 `127.0.0.1` 本机回环地址，局域网其他设备无法访问，全项目无任何向外发起的网络上传请求：[`server.mjs#L121`](./server.mjs#L121)
     ```js
     server.listen(currentPort, '127.0.0.1', () => { ... });
     ```
   - [`.gitignore#L6-L8`](./.gitignore#L6-L8) 默认忽略 `data/*-report.json`，防止本地生成的个人报告被误提交到 Git 仓库。

### 2 项透明边界说明（供审计知情）

1. **口头禅统计的内存瞬时读取**：为了生成「高频口头禅」趣味标签，Antigravity / TRAE / Codex / Cursor 扫描器会在**本机内存中**对历史提问文本（如 `USER_INPUT`、`icube-ai-agent-storage-input-history`、`first_user_message`）执行一次 8 条固定正则匹配，只保留匹配次数（如 `继续: 4`），**原文不会保存、打印或传输**；如果不需要该项，可直接审计或注释上述 3 处正则循环。
2. **本机系统用户名展示**：报告页的 `user.name` 默认读取本机系统用户名（`os.userInfo().username`）仅用于本机页面称呼显示，不会上传；如果你准备截屏或导出海报公开发布，建议先在本地 `data/agy-2026-report.json` 中将 `user.name` 改为自己的昵称后再截图。

---

## 📄 开源协议

采用 [MIT License](./LICENSE) 开源，欢迎 Fork、魔改与 Star ⭐。
