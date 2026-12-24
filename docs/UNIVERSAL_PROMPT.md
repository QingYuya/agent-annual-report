# 通用多 Agent 年度报告生成提示词（Universal Prompt）

> 复制下面任意一段发给你的 AI Coding Agent（**Antigravity / Claude Code / Codex / Cursor / Windsurf / TRAE / Gemini CLI / Cline**），即可为本机生成「2026 Agent Land」电影级交互式年度报告网页。

## 方式一：一句话极简版（推荐直接发给朋友）

```text
请帮我运行 https://github.com/QingYuya/agent-annual-report 生成并打开我的 2026 年度报告（100% 本地离线，只读元数据不读源码）
```

## 方式二：完整指令版（适合深度定制角色评语或手动指定 Agent）

```markdown
请你为我生成一份专属的 **2026 Agent Land 交互式年度总结网页**（项目地址：https://github.com/QingYuya/agent-annual-report）。

请严格遵守以下 3 步与隐私原则：

### 1. 本地隐私零泄露原则（强制）
- 仅在本地离线统计使用元数据：会话时间、活跃天数、最长连签 Streak、24 小时分布、Token 吞吐、主力模型、编程语言文件后缀、工具 / MCP / Subagent 调用次数与高频口头禅。
- **严禁读取、存储或上传任何业务源码、API 密钥、账号凭证或原始隐私正文**。

### 2. 一键扫描并启动预览
- 直接运行：
  `npx -y github:QingYuya/agent-annual-report --agent auto`
  （如需指定当前 Agent，可将 `auto` 替换为 `antigravity` / `claude` / `codex` / `cursor` / `trae` / `gemini` / `git`）
- 如环境不便运行 `npx`，请克隆仓库后执行：
  `git clone https://github.com/QingYuya/agent-annual-report.git && cd agent-annual-report && npm install && npm start -- --agent auto`
- 如果当前环境没有本地历史日志，请先向我询问 4 个简短问题（最常用语言、主要开发时段、今年最难忘的项目、最常用模型），再生成报告。

### 3. 交付结果
- 保持本地预览服务运行，并向我汇报核心数据摘要、解锁的年度角色盲盒称号（8 常规款 + 2 SSR 隐藏款），以及预览链接：
  - 年度报告：`http://127.0.0.1:4176/index.html`
  - 10 款角色图鉴：`http://127.0.0.1:4176/personas.html`
```
