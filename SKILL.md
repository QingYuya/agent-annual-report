---
name: agent-annual-report
description: Generate a TRAE-2026-inspired cinema WebGL interactive annual report and 10-persona holographic collectible card from local privacy-safe AI coding agent usage metadata (Antigravity, Claude Code, Codex, Cursor, TRAE, Gemini CLI, or Git).
---

# Agent Annual Report Skill (2026 Agent Land)

When a user asks to generate or preview their 2026 AI Coding Agent annual report:

## Privacy Rules (Mandatory)
- Only aggregate local metadata (timestamps, active days, streaks, hourly clock, token volume, models, file extensions, tool/subagent counts, safe catchphrase counters).
- Never read, print, store, or transmit source code, secrets, API keys, credentials, or raw private message text.

## Fast One-Command Workflow
1. Run the zero-config CLI (pick `--agent` matching the current environment: `antigravity`, `claude`, `codex`, `cursor`, `trae`, `gemini`, `git`, or `auto`):
   ```bash
   npx -y github:QingYuya/agent-annual-report --agent auto
   ```
   Or if running inside a cloned copy of this repository:
   ```bash
   npm install
   npm start -- --agent auto
   ```
2. Keep the local preview server running (default `http://127.0.0.1:4176`, automatically picks the next free port if busy).
3. Reply to the user with:
   - Key highlights (active days, conversations, token count, favorite model, matched persona from the 10-persona blind-box pool);
   - Clickable local preview URLs:
     - Annual Report: `http://127.0.0.1:4176/index.html`
     - 10-Persona Catalog: `http://127.0.0.1:4176/personas.html`

## Optional MCP Mode
Expose as an MCP stdio server with:
```bash
npx -y github:QingYuya/agent-annual-report mcp
```
Tools: `list_detected_agents`, `list_themes_and_personas`, `scan_agent_usage`, `generate_annual_report`.
