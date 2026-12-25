#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { detectInstalledAgents, scanAgentUsage, applyProfileMode } from '../src/scanners.mjs';
import { startServer } from '../server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const firstArg = args[0];
const KNOWN_CMDS = new Set(['start', 'detect', 'scan', 'personalize', 'serve', 'mcp', 'help', '--help', '-h']);
const cmd = firstArg && !firstArg.startsWith('--') && KNOWN_CMDS.has(firstArg) ? firstArg : firstArg === '-h' || firstArg === '--help' ? 'help' : 'start';

function getFlag(name, fallback) {
  const idx = args.indexOf(`--${name}`);
  return idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--') ? args[idx + 1] : fallback;
}

function hasFlag(name) {
  return args.includes(`--${name}`);
}

function loadCustomCopyFromFlags() {
  const copyFile = getFlag('copy-file', getFlag('file', null));
  const copyJson = getFlag('copy-json', getFlag('json', null));
  if (copyFile && fs.existsSync(copyFile)) {
    return JSON.parse(fs.readFileSync(copyFile, 'utf8'));
  }
  if (copyJson) {
    return JSON.parse(copyJson);
  }
  return null;
}

function mergeCustomCopy(report, customCopy) {
  if (!customCopy || typeof customCopy !== 'object') return report;
  const ALLOWED = [
    'coverSub',
    'journeyNote',
    'clockNote',
    'computeNote',
    'peakDayLead',
    'peakDayQuestion',
    'domainNote',
    'phraseNote',
    'finaleSummary',
    'personaTitle',
    'personaEn',
    'personaDesc',
  ];
  const clean = {};
  for (const k of ALLOWED) {
    if (typeof customCopy[k] === 'string' && customCopy[k].trim()) {
      clean[k] = customCopy[k].trim();
    }
  }
  if (Object.keys(clean).length > 0) {
    report.customCopy = { ...(report.customCopy || {}), ...clean };
    if (clean.personaTitle && report.persona) report.persona.title = clean.personaTitle;
    if (clean.personaEn && report.persona) report.persona.en = clean.personaEn;
    if (clean.personaDesc && report.persona) report.persona.desc = clean.personaDesc;
  }
  return report;
}

function buildStaticHashUrl(webUrl, report) {
  const cleanBase = String(webUrl || '').replace(/#.*$/, '').replace(/\/+$/, '');
  const compressed = zlib.deflateRawSync(Buffer.from(JSON.stringify(report), 'utf8'));
  const zdata = compressed.toString('base64url');
  return `${cleanBase}/#zdata=${zdata}`;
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
  const mode = getFlag('mode', 'auto');
  const customDir = getFlag('dir', undefined);
  const report = scanAgentUsage(agent, { year, mode, customDir, repoPath: customDir });
  mergeCustomCopy(report, loadCustomCopyFromFlags());
  const out = getFlag('out', path.join(ROOT, 'data', 'agy-2026-report.json'));
  const webUrl = getFlag('web-url', process.env.AGENT_REPORT_WEB_URL || null);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(report, null, 2), 'utf8');
  if (hasFlag('summary-json')) {
    console.log(
      JSON.stringify(
        {
          agentId: report.agentId,
          agentName: report.agentName,
          profile: report.profile,
          year: report.year,
          period: report.period,
          activeDays: report.journey.activeDays,
          maxStreak: report.journey.maxStreak,
          mainConversations: report.journey.mainConversations,
          projects: report.journey.scratchProjects,
          peakHourRange: report.clock.peakHourRange,
          clockTitle: report.clock.title,
          totalTokens: report.compute.totalTokens,
          peakDay: report.peakDay,
          favoriteModel: report.models.favorite?.name,
          topDomainsOrLangs: report.models.languages.map((l) => l.name),
          topTools: report.toolchain.tools.slice(0, 4).map((t) => `${t.name}(${t.count})`),
          catchphrases: report.toolchain.catchphrases.map((c) => `${c.label}(${c.count})`),
          persona: report.persona,
          dataFile: out,
          ...(webUrl ? { webReportUrl: buildStaticHashUrl(webUrl, report) } : {}),
        },
        null,
        2
      )
    );
  } else {
    console.log(`Scanned ${report.agentName} (${report.year}, profile=${report.profile}) -> ${out}`);
    console.log(`Active Days: ${report.journey.activeDays} | Conversations: ${report.journey.mainConversations} | Tokens: ${report.compute.totalTokens.toLocaleString()}`);
    console.log(`Matched Persona: ${report.persona.title} (${report.persona.en})`);
    if (webUrl) {
      const hashUrl = buildStaticHashUrl(webUrl, report);
      console.log(`Static Preview URL (hash stays strictly in browser): ${hashUrl}`);
      if (!hasFlag('no-open')) openBrowser(hashUrl);
    }
  }
} else if (cmd === 'personalize') {
  const out = getFlag('out', path.join(ROOT, 'data', 'agy-2026-report.json'));
  const webUrl = getFlag('web-url', process.env.AGENT_REPORT_WEB_URL || null);
  if (!fs.existsSync(out)) {
    console.error(`Report file not found: ${out}. Run "scan" first.`);
    process.exit(1);
  }
  const report = JSON.parse(fs.readFileSync(out, 'utf8'));
  const mode = getFlag('mode', null);
  if (mode) applyProfileMode(report, mode);
  const customCopy = loadCustomCopyFromFlags();
  if (!customCopy) {
    console.error('Missing --file <copy.json> or --json \'<json>\'');
    process.exit(1);
  }
  mergeCustomCopy(report, customCopy);
  fs.writeFileSync(out, JSON.stringify(report, null, 2), 'utf8');
  console.log(`Personalized report copy saved -> ${out} (slots: ${Object.keys(report.customCopy || {}).join(', ')})`);
  if (webUrl) {
    const hashUrl = buildStaticHashUrl(webUrl, report);
    console.log(`Static Preview URL (hash stays strictly in browser): ${hashUrl}`);
    if (!hasFlag('no-open')) openBrowser(hashUrl);
  }
} else if (cmd === 'serve') {
  const port = Number(getFlag('port', process.env.PORT || '4176'));
  const { baseUrl } = await startServer({ port, autoPort: true });
  if (!hasFlag('no-open')) openBrowser(`${baseUrl}/index.html`);
} else if (cmd === 'mcp') {
  await import('../src/mcp-server.mjs');
} else if (cmd === 'start') {
  const agent = getFlag('agent', 'auto');
  const year = Number(getFlag('year', String(new Date().getFullYear())));
  const mode = getFlag('mode', 'auto');
  const customDir = getFlag('dir', undefined);
  const port = Number(getFlag('port', process.env.PORT || '4176'));
  const webUrl = getFlag('web-url', process.env.AGENT_REPORT_WEB_URL || null);
  const report = scanAgentUsage(agent, { year, mode, customDir, repoPath: customDir });
  mergeCustomCopy(report, loadCustomCopyFromFlags());
  const out = path.join(ROOT, 'data', 'agy-2026-report.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(report, null, 2), 'utf8');

  console.log(`\n✨ 2026 ${report.landName || `${report.agentName} LAND`} — 扫描完成（100% 本地离线，零源码读取）`);
  console.log(`   Agent    : ${report.agentName} (${report.agentId}) | 场景模式: ${report.profile === 'office' ? '办公/创作 (office)' : '研发创造 (developer)'}`);
  console.log(`   活跃天数 : ${report.journey.activeDays} 天 | 主线对话: ${report.journey.mainConversations} 场 | Tokens: ${report.compute.totalTokens.toLocaleString()}`);
  console.log(`   年度角色 : ${report.persona.title} (${report.persona.en})\n`);

  if (webUrl) {
    const hashUrl = buildStaticHashUrl(webUrl, report);
    console.log(`🌐 纯静态零上传预览链接（#zdata 仅在本地浏览器解码，不发往任何服务器）：`);
    console.log(`   ${hashUrl}`);
    if (!hasFlag('no-open')) openBrowser(hashUrl);
  } else {
    const { baseUrl } = await startServer({ port, autoPort: true });
    const url = `${baseUrl}/index.html`;
    if (!hasFlag('no-open')) {
      console.log(`\n🚀 正在打开浏览器：${url}（按 Ctrl+C 结束预览服务）`);
      openBrowser(url);
    }
  }
} else {
  console.log(`AGENT LAND 2026 CLI — Universal AI Agent Annual Report
Usage:
  npx -y github:QingYuya/agent-annual-report                                    一键自动扫描本机 Agent 并打开年度报告网页
  npx -y github:QingYuya/agent-annual-report --agent <id> [--mode auto|dev|office]
  node bin/cli.mjs detect                                                       检测本机已安装的 AI Agent 日志目录
  node bin/cli.mjs scan --agent <id> [--mode auto|dev|office] [--summary-json]  扫描元数据并输出摘要供本地 Agent 写评语
  node bin/cli.mjs personalize --file <copy.json> | --json '<json>'             注入本地 Agent 现场创作的专属年度评语
  node bin/cli.mjs serve [--port 4176] [--no-open]                              仅启动本地预览服务
  node bin/cli.mjs mcp                                                          以 MCP Stdio Server 模式运行

Supported --agent values:
  auto (default), antigravity, claude, codex, cursor, gemini, trae, workbuddy, kimi, minimax, git`);
}
