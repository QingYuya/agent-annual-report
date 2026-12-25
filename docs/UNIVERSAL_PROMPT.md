# 通用多 Agent 年度报告生成提示词（Universal Prompt）

> 复制下面任意一段发给你的 AI Agent（**Antigravity / Claude Code / Codex / Cursor / TRAE / WorkBuddy / Kimi Code / MiniMax / Windsurf / Gemini CLI**，无论程序员还是日常办公/内容创作都适用），即可生成一份由你本地 Agent 亲自执笔评语的「2026 Agent Land」电影级交互式年度报告。

## 方式一：一句话极简版（推荐直接发给朋友）

```text
请帮我运行 https://github.com/QingYuya/agent-annual-report 扫描我的本机使用数据，并由你亲自结合我的真实习惯写一份专属走心评语，生成并打开我的 2026 年度报告（纯本地运行，不读取源码）
```

## 方式二：完整指令版（适合深度定制场景模式与个性化文案）

```markdown
请你为我生成一份专属的 **2026 Agent Land 交互式年度总结网页**（项目地址：https://github.com/QingYuya/agent-annual-report）。

请严格遵守以下 3 步与隐私原则：

### 1. 本地隐私零泄露原则（强制）
- 仅在本地离线统计使用元数据：会话时间、活跃天数、最长连签 Streak、24 小时分布、Token 吞吐、主力模型、文件后缀/办公文档类型、工具 / MCP / Subagent 调用次数与高频口头禅。
- **严禁读取、存储或上传任何业务源码、API 密钥、账号凭证或原始隐私正文**。

### 2. 扫描数据 + 由你现场执笔专属评语
1. 克隆并安装后，先运行扫描输出摘要（自动区分开发者 `developer` 与非程序员办公 `office` 场景）：
   `node bin/cli.mjs scan --agent auto --mode auto --summary-json`
   （如需指定当前 Agent，可将 `auto` 替换为 `antigravity` / `claude` / `codex` / `cursor` / `trae` / `workbuddy` / `kimi` / `minimax` / `gemini` / `git`）
2. **不要直接套用千篇一律的模板文案！** 请根据扫描摘要里的真实数据（我是偏写代码还是偏写文档/办公、高峰时段、主力模型、高频工具与口头禅），用轻松走心、带点幽默感的语气，为我写一份 `copy.json`（含 `coverSub`、`journeyNote`、`clockNote`、`computeNote`、`peakDayLead`、`peakDayQuestion`、`domainNote`、`phraseNote`、`finaleSummary`、`personaTitle`、`personaDesc`），并执行：
   `node bin/cli.mjs personalize --file copy.json && node bin/cli.mjs serve`
   *(如果直接跑 `npx`，也可使用 `npx -y github:QingYuya/agent-annual-report --agent auto --copy-file copy.json`)*

### 3. 交付结果
- 保持本地预览服务运行，并向我汇报核心数据摘要、你为我写的年度角色评语，以及预览链接：
  - 年度报告：`http://127.0.0.1:4176/index.html`
  - 10 款角色图鉴：`http://127.0.0.1:4176/personas.html`
```
