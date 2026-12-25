---
name: agent-annual-report
description: Generate a TRAE-2026-inspired cinema WebGL interactive annual report and 10-persona holographic collectible card from local privacy-safe AI agent usage metadata (Antigravity, Claude Code, Codex, Cursor, TRAE, WorkBuddy, Kimi Code, MiniMax, Gemini CLI, or Git), with automatic developer/office dual-track adaptation and Agent-authored personalized commentary.
---

# Agent Annual Report Skill (2026 Agent Land)

When a user asks to generate or preview their 2026 AI Agent annual report:

## Privacy Rules (Mandatory)
- Only aggregate local metadata (timestamps, active days, streaks, hourly clock, token volume, models, file extensions / office document types, tool/subagent counts, safe catchphrase counters).
- Never read, print, store, or transmit source code, secrets, API keys, credentials, or raw private message text.

## Recommended Personalized Workflow (Avoids Generic Template Copy!)
1. Scan local usage metadata and inspect the summary JSON (auto-detects `developer` vs `office` profile, or pass `--mode office` / `--mode dev`):
   ```bash
   node bin/cli.mjs scan --agent auto --mode auto --summary-json
   ```
   (Supported `--agent` values: `auto`, `antigravity`, `claude`, `codex`, `cursor`, `trae`, `workbuddy`, `kimi`, `minimax`, `gemini`, `git`.)
2. **Author bespoke, warm, lightly witty commentary (`customCopy`)** based on the scanned summary (their real `profile`, peak hour, favorite model, top languages or office document types, top tools, catchphrases, and peak day) — write a JSON file `copy.json` with keys `coverSub`, `journeyNote`, `clockNote`, `computeNote`, `peakDayLead`, `peakDayQuestion`, `domainNote`, `phraseNote`, `finaleSummary`, and optionally `personaTitle` / `personaDesc`.
3. Inject your personalized copy and start the local preview server:
   ```bash
   node bin/cli.mjs personalize --file copy.json
   node bin/cli.mjs serve
   ```
   *(Quick zero-clone fallback: `npx -y github:QingYuya/agent-annual-report --agent auto --copy-file copy.json`.)*
4. Keep the local preview server running (default `http://127.0.0.1:4176`, auto-increments if occupied) and reply to the user with their highlights and clickable URLs (`index.html` and `personas.html`).

## Optional MCP Mode
```bash
npx -y github:QingYuya/agent-annual-report mcp
```
Call `scan_agent_usage` then `generate_annual_report(..., custom_copy={...})` to inject your personalized commentary in one step.
