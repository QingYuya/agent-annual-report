#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { detectInstalledAgents, scanAgentUsage } from '../src/scanners.mjs';
import { startServer } from '../server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const firstArg = args[0];
const KNOWN_CMDS = new Set(['start', 'detect', 'scan', 'serve', 'mcp', 'help', '--help', '-h']);
const cmd = firstArg && !firstArg.startsWith('--') && KNOWN_CMDS.has(firstArg) ? firstArg : firstArg === '-h' || firstArg === '--help' ? 'help' : 'start';

function getFlag(name, fallback) {
  const idx = args.indexOf(`--${name}`);
  return idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--') ? args[idx + 1] : fallback;
}

function hasFlag(name) {
  return args.includes(`--${name}`);
}

function openBrowser(url) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {}
}

if (cmd === 'detect') {
  console.log(JSON.stringify(detectInstalledAgents(), null, 2));
} else if (cmd === 'scan') {
  const agent = getFlag('agent', 'auto');
  const year = Number(getFlag('year', String(new Date().getFullYear())));
  const customDir = getFlag('dir', undefined);
  const report = scanAgentUsage(agent, { year, customDir, repoPath: customDir });
  const out = getFlag('out', path.join(ROOT, 'data', 'agy-2026-report.json'));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(report, null, 2), 'utf8');
  console.log(`Scanned ${report.agentName} (${report.year}) -> ${out}`);
  console.log(`Active Days: ${report.journey.activeDays} | Conversations: ${report.journey.mainConversations} | Tokens: ${report.compute.totalTokens.toLocaleString()}`);
  console.log(`Matched Persona: ${report.persona.title} (${report.persona.en})`);
} else if (cmd === 'serve') {
  const port = Number(getFlag('port', process.env.PORT || '4176'));
  const { baseUrl } = await startServer({ port, autoPort: true });
  if (!hasFlag('no-open')) openBrowser(`${baseUrl}/index.html`);
} else if (cmd === 'mcp') {
  await import('../src/mcp-server.mjs');
} else if (cmd === 'start') {
  const agent = getFlag('agent', 'auto');
  const year = Number(getFlag('year', String(new Date().getFullYear())));
  const customDir = getFlag('dir', undefined);
  const port = Number(getFlag('port', process.env.PORT || '4176'));
  const report = scanAgentUsage(agent, { year, customDir, repoPath: customDir });
  const out = path.join(ROOT, 'data', 'agy-2026-report.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(report, null, 2), 'utf8');

  console.log(`\n✨ 2026 ${report.landName || `${report.agentName} LAND`} — 扫描完成（100% 本地离线，零源码读取）`);
  console.log(`   Agent    : ${report.agentName} (${report.agentId})`);
  console.log(`   活跃天数 : ${report.journey.activeDays} 天 | 主线对话: ${report.journey.mainConversations} 场 | Tokens: ${report.compute.totalTokens.toLocaleString()}`);
  console.log(`   年度角色 : ${report.persona.title} (${report.persona.en})\n`);

  const { baseUrl } = await startServer({ port, autoPort: true });
  const url = `${baseUrl}/index.html`;
  if (!hasFlag('no-open')) {
    console.log(`\n🚀 正在打开浏览器：${url}（按 Ctrl+C 结束预览服务）`);
    openBrowser(url);
  }
} else {
  console.log(`AGENT LAND 2026 CLI — Universal AI Coding Agent Annual Report
Usage:
  npx -y github:QingYuya/agent-annual-report                         一键自动扫描本机 Agent 并打开年度报告网页
  npx -y github:QingYuya/agent-annual-report --agent <id>            指定 Agent 扫描并打开网页
  node bin/cli.mjs detect                                            检测本机已安装的 AI Agent 日志目录
  node bin/cli.mjs scan --agent <id> [--year 2026] [--dir <path>]    仅扫描并生成年度报告 JSON
  node bin/cli.mjs serve [--port 4176] [--no-open]                   仅启动本地预览服务
  node bin/cli.mjs mcp                                               以 MCP Stdio Server 模式运行

Supported --agent values:
  auto (default), antigravity, claude, codex, cursor, gemini, trae, git`);
}
