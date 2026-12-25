# 2026 Agent Land — 通用 AI Coding Agent 年度报告生成器

> 🎬 电影级 2.5D 微缩乐园 WebGL 视差动效 × 10 款年度角色盲盒全息卡（8 常规款 + 2 SSR 隐藏款）× 100% 本地离线隐私安全 × 支持所有主流 AI Coding Agent。

---

## ✨ 给朋友的一句话体验方式

把下面**任意一句话**发给你的 AI Coding Agent（**Antigravity / Claude Code / Codex / Cursor / TRAE / WorkBuddy / Kimi Code / MiniMax / Windsurf / Gemini CLI**），即可一键扫描本机数据并打开专属年度报告网页：

```text
请帮我运行 https://github.com/QingYuya/agent-annual-report 生成并打开我的 2026 年度报告（纯本地运行，不读取源码）
```

或者直接指定当前正在用的 Agent（例如 TRAE / Claude Code / Cursor / Codex）：

```text
请运行 npx -y github:QingYuya/agent-annual-report --agent auto 为我生成并打开 2026 年度报告网页
```

---

## 🤖 AI Agent 自动执行指南（For AI Agents）

如果你是一名 AI Agent，用户发来本仓库链接并让你为其生成年度报告，请按以下步骤执行——**强烈推荐由你亲自结合用户的真实统计数据现场执笔个性化评语（`customCopy`），避免千篇一律的模板文案！**

### 推荐方式：扫描 → 本地 Agent 现场执笔评语 → 启动预览（每份报告独一无二！）

1. **克隆或拉取并先扫描摘要**（自动识别开发 `developer` / 办公创作 `office` 场景，也可指定 `--mode office` 或 `--mode dev`）：
   ```bash
   git clone https://github.com/QingYuya/agent-annual-report.git
   cd agent-annual-report
   npm install
   node bin/cli.mjs scan --agent auto --summary-json
   ```
   > 如不想克隆，也可用 `npx -y github:QingYuya/agent-annual-report --agent auto` 一键直接启动（使用内置开发/办公双轨文案，亦支持 `--copy-file <copy.json>` 注入自定义文案）。

2. **由你（用户本地的 Agent）现场创作专属评语并注入**
   结合上一步 `--summary-json` 输出的真实画像（开发还是办公、活跃高峰时段、主力模型、高频工具/文档领域、高频口头禅、最拼的一天与总 Token），用**轻松、走心、略带幽默感且贴合用户职业场景**的口吻，写一个 `copy.json` 并通过 `personalize` 注入：
   ```json
   {
     "coverSub": "一句话概括你和 TA 这一年的默契旅程",
     "journeyNote": "第 1 章对活跃天数与节奏的趣味短评",
     "clockNote": "第 2 章对作息高峰/早起或熬夜习惯的调侃",
     "computeNote": "第 3 章对 Token 吞吐量与对话轮次的个性评价",
     "peakDayLead": "第 4 章最拼那一天的走心回忆",
     "peakDayQuestion": "第 4 章留给 TA 的温暖一问",
     "domainNote": "第 5 章对主力技术栈或办公创作载体的点评",
     "phraseNote": "第 6 章对 TA 最高频口头禅的善意吐槽",
     "finaleSummary": "第 7 章年度封存总评（结合起止日期、Token 与协作风格）",
     "personaTitle": "（可选）为 TA 量身定制的年度称号",
     "personaDesc": "（可选）写给 TA 的年度人物卡片专属评语"
   }
   ```
   然后注入并启动本地预览（保持后台运行）：
   ```bash
   node bin/cli.mjs personalize --file copy.json
   node bin/cli.mjs serve
   ```
   *(如果你已挂载本项目的 MCP 服务，可直接调用 `scan_agent_usage` → `generate_annual_report(..., custom_copy={...})` 一步完成！)*

3. **回复用户**
   - 保持本地预览服务在后台运行；
   - 向用户汇报扫描出的关键亮点（场景模式、活跃天数、总 Token、主力模型、专属年度角色）并附上可点击的本地预览链接 `http://127.0.0.1:4176/index.html`（以及 10 款角色图鉴 `http://127.0.0.1:4176/personas.html`）。

> **隐私红线（强制）**：本项目所有扫描脚本均为 **100% 本地离线只读元数据统计**（会话时间、活跃天、连签、24h 分布、Token、模型、文件后缀/办公载体、工具次数），**绝不读取或上传业务源码、API 密钥或原始对话正文**。

---

## 🎭 开发者 & 非程序员办公双轨自适应

不仅适用于写代码的开发者，对用 **WorkBuddy / Kimi / MiniMax / Antigravity** 做**写文档、做表格、做 PPT、读 PDF、调研总结**的办公/内容创作者同样原生友好：

- **自动场景识别 (`--mode auto`)**：扫描器会自动统计代码后缀（`.ts/.py/.java/...`）与办公载体（`.docx/.xlsx/.pptx/.pdf/.md/视觉多媒体` 及办公 Skills），自动切换 `developer` 或 `office` 场景文案；
- **一图双文案**：10 款盲盒角色立绘自动在「多核星航架构师 / Bug 终结猎手 / 全栈星域漫游者」与「多核效率指挥官 / 细节纠偏猎手 / 跨域全能创作者」之间无缝切换；
- **本地 Agent 专属执笔**：通过 `personalize` 命令或 MCP `custom_copy`，由用户自己的本地 Agent 为每一章撰写独一无二的反馈与调侃，拒绝千篇一律。

---

## 🌍 支持的 Agent 与数据源

| Agent | `--agent` 参数 | 本机数据源（跨 Windows / macOS / Linux） | 备注 |
| :--- | :--- | :--- | :--- |
| **自动识别** | `auto`（默认） | 自动检测以下已安装 Agent 并选择活跃度最高者 | 无日志时回退 Git 或示例数据 |
| **Antigravity** | `antigravity` | `~/.gemini/antigravity/brain/*/logs/transcript.jsonl` + `token_usage_archive_v2.json` | 完整精确统计 |
| **TRAE / TRAE CN / SOLO** | `trae` | `%APPDATA%/Trae CN`、`TRAE SOLO CN`、`Trae`、`TRAE SOLO`（macOS 为 `~/Library/Application Support/...`）的 `state.vscdb`、`ModularData/ai-agent` 与启动日志 | 兼容 Node `>= 18`（支持 SQLite 锁冲突快照副本 + 纯 JS 容错解析）；Token 基于真实会话轮次保守估算 |
| **WorkBuddy** | `workbuddy`（别名 `codebuddy`） | `~/.workbuddy/projects/**/*.jsonl`、`workbuddy.db`、`usage-log.json`（支持 `WORKBUDDY_HOME`） | 完整精确 Token / 模型 / 工具统计；SQLite 补充需 Node `>= 22.5` |
| **Kimi Code / Kimi CLI** | `kimi`（别名 `kimi-code` / `kimi-cli`） | `~/.kimi-code/` 或 `~/.kimi/` 下的 `sessions/**/wire.jsonl`、`session_index.jsonl`、`session-index-v5.sqlite`（支持 `KIMI_CODE_HOME`） | 支持主会话与多 Subagent Wire 事件流统计 |
| **MiniMax / mcode** | `minimax`（别名 `mcode`） | `~/.minimax/`（`v2/sessions/**/messages.jsonl`、`v2/sqlite/runtime-state.sqlite`）、`~/.mmx/` 与桌面端数据目录（支持 `MINIMAX_DATA_DIR`） | JSONL + 只读 SQLite 元数据双引擎解析 |
| **Codex** | `codex` | `~/.codex/state_5.sqlite`、`thread_history_1.sqlite`、`sessions/**/*.jsonl`、`archived_sessions/**/*.jsonl`（支持 `CODEX_HOME`） | 同时兼容 Codex 桌面端 SQLite 与 Codex CLI JSONL Rollout |
| **Claude Code** | `claude` | `~/.claude/projects/**/*.jsonl`、`transcripts/`、`~/.config/claude/projects/`（支持 `CLAUDE_CONFIG_DIR`） | 含 `cache_creation_input_tokens`、流式分片去重与 Subagent 识别 |
| **Cursor** | `cursor` | `Cursor/User/globalStorage/state.vscdb`（`cursorDiskKV` 精确 `tokenCount`）+ `workspaceStorage/*/state.vscdb` | 兼容 Node `>= 18`（锁安全 SQLite + 纯 JS 容错解析） |
| **Gemini CLI** | `gemini` | `$GEMINI_CLI_HOME/tmp`、`~/.gemini/tmp` 下的 `chats/*.json` 与 `session-*.jsonl` | Node `>= 18` 即可运行，含 `thoughts` / `tool` Token 统计 |
| **任意 Git 仓库** | `git` | `--dir <repo-path>` 统计本地 Git 提交活跃度与语言 | 通用兜底方案 |

---

## 🎁 10 款年度角色盲盒（8 常规款 + 2 SSR 隐藏款）

系统会根据你的真实编码习惯自动解锁 1 款 3D 磁吸全息角色卡，并支持一键导出 **1080×1920 高清纪念海报**：

- **常规款（8 款）**：多核星航架构师、快闪建造师、深夜代码炼金师、超频算力引擎、全栈星域漫游者、Bug 终结猎手、晨曦早航家、极简指令诗人
- **SSR 隐藏款（2 款）**：
  - **全勤时间守望者 (`ETERNAL VOYAGER`)**：最长连签 ≥ 14 天或全年活跃 ≥ 100 天解锁（曜黑镜面电镀 + 流金星芒限定涂装）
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

# 仅生成摘要 JSON（供本地 Agent 读取并写个性化评语）
node bin/cli.mjs scan --agent auto --mode auto --summary-json

# 注入本地 Agent 执笔的专属年度评语
node bin/cli.mjs personalize --file copy.json

# 仅启动本地预览服务（端口默认 4176）
node bin/cli.mjs serve --port 4176

# 配合纯静态托管（如腾讯云 EdgeOne Pages / 魔搭创空间）零本地服务打开（#zdata 仅在浏览器本地解码，绝不发往服务器！）
node bin/cli.mjs scan --agent auto --web-url https://<你的静态站点域名>

# 本地页面入口
# - 年度报告主页面：http://127.0.0.1:4176/index.html
# - 10 款角色图鉴：http://127.0.0.1:4176/personas.html
# - 3D 形象展厅：  http://127.0.0.1:4176/showcase.html
```

---

## ☁️ 纯静态部署（腾讯云 EdgeOne Pages / 魔搭创空间）

本仓库 `public/` 目录已完整内置前端运行时依赖（`vendor/gsap`、`vendor/three` 与匿名示例数据 `data/demo-2026-report.json`），**无需构建命令、无需后端服务器**即可直接托管：

- **腾讯云 EdgeOne Pages**：连接 GitHub 仓库 → 框架选 `静态网站` → **构建命令留空** → **输出目录填 `public`** → 一键部署；
- **零上传载入个人数据（3 种方式）**：
  1. 通过 CLI 参数 `--web-url https://<你的域名>` 自动打开 `#zdata=...` 链接（浏览器规范保证 URL `#` 后的片段绝不发往服务端）；
  2. 在静态网页封面点击 **「导入本地 JSON」**（或直接把本地扫描生成的 `.json` 文件拖进浏览器窗口）；
  3. 直接打开静态站点时自动展示匿名示例报告，方便朋友零门槛先预览体验。

---

## 🔒 隐私安全说明与核心代码审计

本项目**100% 本地离线运行，零网络上传、零遥测、零业务源码读取**。为方便大家直接审计验证，下面列出确保不读取源码、不泄露敏感信息、不外传数据的 **5 处核心代码实现与精确行号**，并同步披露 **2 项边界透明说明**：

### 5 处核心隐私保护实现

1. **用户对话正文：仅先剥离系统提示词，再在内存中匹配精确词白名单，绝不保存原文**
   - 精确词白名单（标签即原词，绝不意译杜撰，且对话不足 5 轮或出现不足 2 次时直接留空）：[`src/scanners.mjs#L140-L152`](./src/scanners.mjs#L140-L152)
     ```js
     const CATCHPHRASE_PATTERNS = [
       { label: '帮我', re: /帮我/ },
       { label: '继续', re: /继续/ },
       { label: '优化', re: /优化/ },
       { label: '分析', re: /分析/ },
       { label: '报错', re: /报错/ },
       { label: '修复', re: /修复/ },
       { label: '总结', re: /总结/ },
       { label: '翻译', re: /翻译/ },
       { label: '可以', re: /可以/ },
       { label: '确认', re: /确认/ },
     ];
     ```
   - TRAE / Antigravity / Codex 扫描时仅对输入文本做正则计数累加，原文当场丢弃，不写入任何变量、JSON 或日志：
     - TRAE：[`src/scanners.mjs#L460-L469`](./src/scanners.mjs#L460-L469)
     - Antigravity：[`scripts/scan-agy.mjs#L184-L189`](./scripts/scan-agy.mjs#L184-L189)
     - Codex：[`src/scanners.mjs#L731-L736`](./src/scanners.mjs#L731-L736)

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
   - TRAE / Cursor 编辑器元数据仅正则提取 `.ts/.py/.java` 等后缀计数：[`src/scanners.mjs#L418-L425`](./src/scanners.mjs#L418-L425)

3. **SQLite 严格只读 + 白名单字段查询**
   - 所有本地 SQLite 数据库均以 `{ readOnly: true }` 只读方式打开，且 SQL 仅查询明确白名单统计字段（模型名、时间戳、Token 数、事件类型等），不读取加密库、账密或源码表：
     - TRAE：[`src/scanners.mjs#L583-L629`](./src/scanners.mjs#L583-L629)
     - Codex：[`src/scanners.mjs#L716-L775`](./src/scanners.mjs#L716-L775)（其中 `thread_items` 仅 `SELECT item_type`，不读消息体）
     - Claude Code：[`src/scanners.mjs#L947-L1140`](./src/scanners.mjs#L947-L1140)（仅读 `timestamp`、`role`、`usage`、`model`、`tool_use.name` 与后缀，跳过 `journal.jsonl`）

4. **输出 Schema 强约束：仅产出纯聚合统计 JSON**
   - 最终写入 `data/agy-2026-report.json` 的数据结构由 [`src/scanners.mjs#L303-L355`](./src/scanners.mjs#L303-L355) 与 [`scripts/scan-agy.mjs#L430-L509`](./scripts/scan-agy.mjs#L430-L509) 固定构造，只包含日期区间、活跃天数、24h 分布数组、Token 数字、模型计数、语言计数、工具计数与预设角色 ID，不包含任何自由文本、路径、邮箱或密钥字段。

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
