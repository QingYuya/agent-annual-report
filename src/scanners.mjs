import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scanAntigravity } from '../scripts/scan-agy.mjs';
import { matchPersonaFromStats, PERSONAS } from '../public/js/personas.js';

let DatabaseSync = null;
try {
  ({ DatabaseSync } = await import('node:sqlite'));
} catch {
  // Node < 22.5 fallback: SQLite-backed agents (TRAE/Codex/Cursor) gracefully degrade to log/JSONL scanning
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HOME = os.homedir();

function withReadOnlySqlite(dbPath, fn) {
  if (!DatabaseSync || !fs.existsSync(dbPath)) return false;
  try {
    const db = new DatabaseSync(dbPath, { readOnly: true });
    try {
      fn(db);
      return true;
    } finally {
      try { db.close(); } catch {}
    }
  } catch {
    // Retry via temp snapshot copy when host app (TRAE/Cursor/WorkBuddy) holds an active SQLite lock
    let tmpDir = null;
    try {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aar-sqlite-'));
      const base = path.basename(dbPath);
      const tmpDb = path.join(tmpDir, base);
      fs.copyFileSync(dbPath, tmpDb);
      for (const suf of ['-wal', '-shm']) {
        if (fs.existsSync(dbPath + suf)) {
          try { fs.copyFileSync(dbPath + suf, tmpDb + suf); } catch {}
        }
      }
      const db = new DatabaseSync(tmpDb, { readOnly: true });
      try {
        fn(db);
        return true;
      } finally {
        try { db.close(); } catch {}
      }
    } catch {
      return false;
    } finally {
      if (tmpDir) {
        try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
      }
    }
  }
}

function extractBalancedJsonAfter(text, keyMarker, maxMatches = 8) {
  const results = [];
  let pos = 0;
  while (results.length < maxMatches) {
    const idx = text.indexOf(keyMarker, pos);
    if (idx === -1) break;
    pos = idx + keyMarker.length;
    // Search within 120 chars after keyMarker for JSON start '{' or '['
    let start = -1;
    for (let i = pos; i < Math.min(text.length, pos + 120); i++) {
      const ch = text[i];
      if (ch === '{' || ch === '[') { start = i; break; }
    }
    if (start === -1) continue;
    const openCh = text[start];
    const closeCh = openCh === '{' ? '}' : ']';
    let depth = 0;
    let inStr = false;
    let esc = false;
    let end = -1;
    const limit = Math.min(text.length, start + 500_000);
    for (let i = start; i < limit; i++) {
      const c = text[i];
      if (inStr) {
        if (esc) { esc = false; }
        else if (c === '\\') { esc = true; }
        else if (c === '"') { inStr = false; }
      } else {
        if (c === '"') { inStr = true; }
        else if (c === openCh) { depth++; }
        else if (c === closeCh) {
          depth--;
          if (depth === 0) { end = i + 1; break; }
        }
      }
    }
    if (end !== -1) {
      try {
        results.push(JSON.parse(text.slice(start, end)));
        pos = end;
      } catch {}
    }
  }
  return results;
}
const APPDATA =
  process.platform === 'win32'
    ? process.env.APPDATA || path.join(HOME, 'AppData', 'Roaming')
    : process.platform === 'darwin'
      ? path.join(HOME, 'Library', 'Application Support')
      : process.env.XDG_CONFIG_HOME || path.join(HOME, '.config');

const EXT_TO_LANG = {
  '.ts': 'TypeScript', '.tsx': 'TypeScript',
  '.js': 'JavaScript', '.jsx': 'JavaScript', '.mjs': 'JavaScript', '.cjs': 'JavaScript',
  '.py': 'Python', '.java': 'Java', '.kt': 'Kotlin', '.go': 'Go', '.rs': 'Rust',
  '.html': 'HTML/CSS', '.css': 'HTML/CSS', '.scss': 'HTML/CSS', '.vue': 'Vue',
  '.cs': 'C#', '.cpp': 'C/C++', '.c': 'C/C++', '.sql': 'SQL', '.sh': 'Shell', '.ps1': 'PowerShell',
};

const EXT_TO_OFFICE = {
  '.docx': '文档写作', '.doc': '文档写作', '.md': '文档写作', '.txt': '文档写作', '.rtf': '文档写作',
  '.xlsx': '数据表格', '.xls': '数据表格', '.csv': '数据表格',
  '.pptx': '演示 PPT', '.ppt': '演示 PPT', '.key': '演示 PPT',
  '.pdf': 'PDF 研读',
  '.png': '视觉与多媒体', '.jpg': '视觉与多媒体', '.jpeg': '视觉与多媒体', '.webp': '视觉与多媒体',
  '.svg': '视觉与多媒体', '.mp4': '视觉与多媒体', '.mov': '视觉与多媒体', '.mp3': '视觉与多媒体', '.wav': '视觉与多媒体',
};

const OFFICE_SIGNAL_RE = /word|office|docx?|excel|xlsx|ppt|pptx|pdf|gdocs|notion|feishu|lark|tencent[-_]?docs|invideo|kling|present_files|webSearch|文档|表格|演示|总结|润色|翻译|文案|报告/i;

function extractFileDomains(str, langsMap, officeMap) {
  const s = String(str || '');
  const codeMatches = s.match(/\.(tsx?|jsx?|mjs|cjs|py|java|kt|go|rs|html|css|scss|vue|cs|cpp|c|sql|sh|ps1)\b/gi);
  if (codeMatches && langsMap) {
    for (const m of codeMatches) {
      const lang = EXT_TO_LANG[m.toLowerCase()];
      if (lang) langsMap[lang] = (langsMap[lang] || 0) + 1;
    }
  }
  const officeMatches = s.match(/\.(docx?|md|txt|rtf|xlsx?|csv|pptx?|key|pdf|png|jpe?g|webp|svg|mp4|mov|mp3|wav)\b/gi);
  if (officeMatches && officeMap) {
    for (const m of officeMatches) {
      const dom = EXT_TO_OFFICE[m.toLowerCase()];
      if (dom) officeMap[dom] = (officeMap[dom] || 0) + 1;
    }
  }
}

// Exact-keyword catchphrase whitelist: label === matched literal keyword (never paraphrase or fabricate!)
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

function extractRealUserText(raw) {
  let s = String(raw || '');
  // Extract ONLY genuine human query when wrapped by agent tags (Antigravity / WorkBuddy)
  const uqMatch = s.match(/<(?:USER_REQUEST|user_query)\b[^>]*>([\s\S]*?)<\/(?:USER_REQUEST|user_query)>/i);
  if (uqMatch) {
    s = uqMatch[1];
  } else {
    // Strip all known system-injected prompt blocks before matching catchphrases
    s = s
      .replace(/<system-reminder[\s\S]*?<\/system-reminder>/gi, '')
      .replace(/<system_instruction[\s\S]*?<\/system_instruction>/gi, '')
      .replace(/<environment_context[\s\S]*?<\/environment_context>/gi, '')
      .replace(/<user_instructions[\s\S]*?<\/user_instructions>/gi, '')
      .replace(/<available_skills[\s\S]*?<\/available_skills>/gi, '')
      .replace(/<CONTEXT_SUMMARY[\s\S]*?<\/CONTEXT_SUMMARY>/gi, '')
      .replace(/<ADDITIONAL_METADATA[\s\S]*?<\/ADDITIONAL_METADATA>/gi, '')
      .replace(/<SYSTEM_MESSAGE[\s\S]*?<\/SYSTEM_MESSAGE>/gi, '')
      .replace(/<command-message[\s\S]*?<\/command-message>/gi, '');
  }
  s = s.trim();
  if (!s || s.startsWith('<') || s.length > 1200) return '';
  return s;
}

function recordCatchphrases(raw, catchCounts) {
  const realText = extractRealUserText(raw);
  if (!realText) return;
  for (const cp of CATCHPHRASE_PATTERNS) {
    if (cp.re.test(realText)) catchCounts[cp.label]++;
  }
}

function finalizeCatchphrases(catchCounts, userTurns = 0) {
  // Never fabricate "most frequent phrases" when sample size is too small (< 5 real user turns)
  if (userTurns < 5) return [];
  return Object.entries(catchCounts)
    .filter(([, c]) => c >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, count]) => ({ label, count }));
}

function toLocalParts(tsInput) {
  const d = new Date(tsInput);
  if (Number.isNaN(d.getTime())) return null;
  return {
    dateKey: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    month: d.getMonth() + 1,
    day: d.getDate(),
    hour: d.getHours(),
    minute: d.getMinutes(),
    ts: d.getTime(),
  };
}

function objectIdToMs(hexId) {
  if (typeof hexId !== 'string' || !/^[0-9a-fA-F]{24}$/.test(hexId)) return null;
  const sec = parseInt(hexId.slice(0, 8), 16);
  if (sec < 1700000000 || sec > 2000000000) return null;
  return sec * 1000;
}

function cleanTraeModelName(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/^(?:solo_[a-z0-9_]+|agent|assistant|chat|builder)__/i, '')
    .replace(/^(solo_agent|solo_coder|agent|assistant|chat|builder)_?\d*[_-]+/i, '')
    .replace(/^\d+_-_/, '')
    .replace(/_null$/i, '')
    .trim();
  return cleaned || null;
}

function walkJsonl(dir, maxFiles = 300) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const stack = [dir];
  while (stack.length && out.length < maxFiles) {
    const cur = stack.pop();
    let entries;
    try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const full = path.join(cur, e.name);
      if (e.isDirectory()) stack.push(full);
      else if (e.name.endsWith('.jsonl')) out.push(full);
      if (out.length >= maxFiles) break;
    }
  }
  return out;
}

function recordTimestamp(lp, dailyMap, hourly, convId, earliestRef, latestRef) {
  if (!lp) return;
  if (!dailyMap[lp.dateKey]) {
    dailyMap[lp.dateKey] = { userTurns: 0, modelTurns: 0, tokens: 0, convs: new Set(), durationMs: 0, timestamps: [] };
  }
  if (convId) dailyMap[lp.dateKey].convs.add(convId);
  dailyMap[lp.dateKey].timestamps.push(lp.ts);
  hourly[lp.hour] += 1;

  const mins = lp.hour * 60 + lp.minute;
  if (lp.hour >= 5 && lp.hour < 12 && (!earliestRef.val || mins < earliestRef.val.mins)) {
    earliestRef.val = { mins, label: `${lp.month}月${lp.day}日 ${lp.hour}点${String(lp.minute).padStart(2, '0')}分` };
  }
  if (!earliestRef.fallback || mins < earliestRef.fallback.mins) {
    earliestRef.fallback = { mins, label: `${lp.month}月${lp.day}日 ${lp.hour}点${String(lp.minute).padStart(2, '0')}分` };
  }
  const nScore = lp.hour < 5 ? mins + 1440 : lp.hour >= 20 ? mins : -1;
  if (nScore > 0 && (!latestRef.val || nScore > latestRef.val.nScore)) {
    latestRef.val = { nScore, label: `${lp.month}月${lp.day}日 ${lp.hour}点${String(lp.minute).padStart(2, '0')}分` };
  }
}

function buildGenericReport({
  agentId,
  agentName,
  landName,
  userName,
  plan,
  year,
  dailyMap,
  hourly,
  totalTokens,
  inputTokens,
  outputTokens,
  cacheTokens,
  userTurns,
  modelTurns,
  totalToolCalls,
  mcpToolCalls,
  subagentInvocations,
  modelsMap,
  langsMap,
  officeMap = {},
  toolsMap,
  mcpServers = [],
  subagents = [],
  catchphrases = [],
  projectsCount = 0,
  earliest = null,
  latestNight = null,
  mode = 'auto',
}) {
  const sortedDays = Object.keys(dailyMap).sort();
  const activeDays = sortedDays.length || 1;
  const todayLocal = toLocalParts(Date.now())?.dateKey || new Date().toISOString().slice(0, 10);
  const startKey = sortedDays[0] || `${year}-01-01`;
  const endKey = sortedDays[sortedDays.length - 1] || todayLocal;
  const yearCap = `${year}-12-31`;
  const refEndKey = todayLocal > yearCap ? yearCap : (todayLocal >= endKey ? todayLocal : endKey);
  const daysSinceFirst = Math.max(
    1,
    Math.floor((new Date(`${refEndKey}T00:00:00Z`).getTime() - new Date(`${startKey}T00:00:00Z`).getTime()) / 86400000) + 1
  );

  let maxStreak = 0, cur = 0, prevT = null;
  for (const dk of sortedDays) {
    const t = new Date(`${dk}T00:00:00Z`).getTime();
    cur = prevT !== null && t - prevT === 86400000 ? cur + 1 : 1;
    if (cur > maxStreak) maxStreak = cur;
    prevT = t;
  }

  const codeTotal = Object.values(langsMap || {}).reduce((s, v) => s + v, 0);
  const officeFileTotal = Object.values(officeMap || {}).reduce((s, v) => s + v, 0);
  let officeToolHits = 0;
  for (const [k, v] of Object.entries(toolsMap || {})) {
    if (OFFICE_SIGNAL_RE.test(k)) officeToolHits += Number(v || 1) * 3;
  }
  for (const srv of mcpServers || []) {
    if (OFFICE_SIGNAL_RE.test(srv.name || '')) officeToolHits += Number(srv.count || 1) * 3;
  }
  const officeScore = officeFileTotal * 2 + officeToolHits;
  const devScore = codeTotal * 2;
  const normalizedMode = String(mode || 'auto').toLowerCase();
  const profile =
    normalizedMode === 'office'
      ? 'office'
      : normalizedMode === 'dev' || normalizedMode === 'developer'
        ? 'developer'
        : officeScore > devScore * 0.85 && (officeScore > 0 || agentId === 'workbuddy')
          ? 'office'
          : 'developer';

  let peakHour = 14, maxH = -1;
  hourly.forEach((v, h) => { if (v > maxH) { maxH = v; peakHour = h; } });
  const clockMeta = profile === 'office'
    ? (
        peakHour >= 6 && peakHour < 11 ? { title: '晨曦早航家', copy: '晨光刚照亮桌面，你的效率就已经满电起飞' } :
        peakHour >= 11 && peakHour < 14 ? { title: '正午冲浪手', copy: '别人还在纠结午饭吃什么，你的任务已经丝滑交付' } :
        peakHour >= 14 && peakHour < 18 ? { title: '午后漫游家', copy: '午后的阳光让人犯困，你的灵感和效率却始终在线' } :
        peakHour >= 18 && peakHour < 22 ? { title: '暮色创作者', copy: '夜幕降临时，你才真正开启高能产出模式' } :
        { title: '深夜炼金师', copy: '万籁俱寂的星夜，是你和 AI 搭档最默契的黄金时段' }
      )
    : (
        peakHour >= 6 && peakHour < 11 ? { title: '晨曦早航家', copy: '晨光刚洒进代码库，你的灵感就已经满电起飞' } :
        peakHour >= 11 && peakHour < 14 ? { title: '正午冲浪手', copy: '别人还在纠结午饭吃什么，你的需求已经丝滑落地' } :
        peakHour >= 14 && peakHour < 18 ? { title: '午后漫游家', copy: '午后的阳光让人犯困，你的进度条和思维却始终在线' } :
        peakHour >= 18 && peakHour < 22 ? { title: '暮色建造师', copy: '夜幕降临时，你才真正开启高能输出模式' } :
        { title: '深夜炼金师', copy: '万籁俱寂的星夜，是你和 Agent 最默契的黄金时段' }
      );

  let peakDay = { dateLabel: '高光日', activeHours: 1.5, modelTurns: 12, conversations: 1, tokens: 0 };
  let bestScore = -1;
  for (const [dk, info] of Object.entries(dailyMap)) {
    const tsSorted = (info.timestamps || []).slice().sort((a, b) => a - b);
    let estMs = info.durationMs || 0;
    if (!estMs && tsSorted.length > 1) {
      for (let i = 1; i < tsSorted.length; i++) {
        const g = tsSorted[i] - tsSorted[i - 1];
        if (g > 0 && g <= 45 * 60 * 1000) estMs += g;
      }
    }
    const activeHours = Math.max(0.5, Math.round((Math.max(estMs, 1800000) / 3600000) * 100) / 100);
    const score = activeHours * 10 + (info.modelTurns || 0) * 0.5 + (info.userTurns || 0) * 2 + (info.convs?.size || 0) * 4;
    if (score > bestScore) {
      bestScore = score;
      const [, m, d] = dk.split('-');
      peakDay = {
        dateKey: dk,
        dateLabel: `${Number(m)}月${Number(d)}日`,
        activeHours,
        userTurns: info.userTurns || 0,
        modelTurns: info.modelTurns || Math.max(1, info.convs?.size || 1) * 6,
        conversations: info.convs?.size || 1,
        tokens: info.tokens || 0,
      };
    }
  }

  const modelsList = Object.entries(modelsMap)
    .map(([name, m]) => ({ name, turns: m.turns, tokens: m.tokens || m.turns * 120000, days: Math.max(1, m.days.size) }))
    .sort((a, b) => b.tokens - a.tokens || b.turns - a.turns);

  const languages = Object.entries(langsMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  const domains = Object.entries(officeMap || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  const effectiveLanguages = profile === 'office' && domains.length > 0 ? domains : languages;

  const tools = Object.entries(toolsMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({ name, count }));

  const uniqueConvs = new Set();
  for (const d of Object.values(dailyMap)) {
    for (const c of d.convs || []) uniqueConvs.add(c);
  }
  const cacheHitRate = totalTokens > 0 ? Math.round((cacheTokens / totalTokens) * 1000) / 10 : 0;

  const report = {
    generatedAt: new Date().toISOString(),
    agentId,
    agentName,
    landName,
    profile,
    year,
    user: { name: userName || os.userInfo().username || 'Builder', plan: plan || 'Pro' },
    period: { start: startKey, end: endKey },
    journey: {
      daysSinceFirst,
      activeDays,
      maxStreak,
      mainConversations: uniqueConvs.size || activeDays,
      subagentConversations: subagentInvocations,
      totalConversations: uniqueConvs.size + subagentInvocations,
      scratchProjects: projectsCount,
    },
    clock: {
      title: clockMeta.title,
      copy: clockMeta.copy,
      peakHourRange: `${String(peakHour).padStart(2, '0')}:00-${String((peakHour + 1) % 24).padStart(2, '0')}:00`,
      peakHour,
      hourly: hourly.map((v) => Math.round(v * 10) / 10),
      earliest: earliest || { label: `${Number(startKey.split('-')[1])}月${Number(startKey.split('-')[2])}日 9点30分` },
      latestNight,
    },
    compute: {
      userTurns,
      modelTurns,
      totalRequests: modelTurns,
      totalTokens,
      inputTokens,
      outputTokens,
      cacheTokens,
      cacheHitRate,
      booksEquivalent: Math.max(1, Math.round((totalTokens / 900000) * 10) / 10),
    },
    peakDay,
    models: {
      count: modelsList.length || 1,
      favorite: modelsList[0] || { name: `${agentName} Auto`, days: activeDays, turns: modelTurns, tokens: totalTokens },
      list: modelsList,
      languages: effectiveLanguages,
      domains,
    },
    toolchain: {
      totalToolCalls,
      mcpToolCalls,
      subagentInvocations,
      tools,
      mcpServers,
      subagents,
      catchphrases,
    },
  };

  const matched = matchPersonaFromStats(report);
  report.persona = {
    id: matched.id,
    tier: matched.tier,
    title: matched.title,
    en: matched.en,
    desc: matched.desc,
  };
  return report;
}

// =========================================================================
// DEDICATED TRAE CN / TRAE SOLO CN / TRAE DESKTOP SCANNER (SQLite + Pure-JS Fallback + Logs)
// =========================================================================
function getTraeCandidateRoots(customDir = null) {
  if (customDir) return [customDir].filter((p) => fs.existsSync(p));
  const candidates = [
    process.env.TRAE_DATA_DIR,
    path.join(APPDATA, 'Trae CN'),
    path.join(APPDATA, 'TRAE SOLO CN'),
    path.join(APPDATA, 'Trae'),
    path.join(APPDATA, 'TRAE SOLO'),
    path.join(APPDATA, 'TRAE'),
    path.join(APPDATA, 'Trae - Insiders'),
    path.join(APPDATA, 'Trae CN - Insiders'),
  ];
  const seen = new Set();
  const out = [];
  for (const p of candidates) {
    if (!p || !fs.existsSync(p)) continue;
    const norm = process.platform === 'win32' ? p.toLowerCase() : p;
    if (seen.has(norm)) continue;
    seen.add(norm);
    out.push(p);
  }
  return out;
}

function scanTrae(year = 2026, customDir = null, { ignoreYearFilter = false, forcePureJs = false } = {}) {
  const roots = getTraeCandidateRoots(customDir);

  const dailyMap = {};
  const hourly = new Array(24).fill(0);
  const modelsMap = {};
  const langsMap = {};
  const toolsMap = {};
  const catchCounts = Object.fromEntries(CATCHPHRASE_PATTERNS.map((p) => [p.label, 0]));
  const earliestRef = { val: null };
  const latestRef = { val: null };

  const seenSessions = new Set();
  const seenWorkspaces = new Set();
  let userTurns = 0;
  let chatStoreTurns = 0;
  let soloAgentSessions = 0;
  let cmdExecutions = 0;
  let launchCount = 0;

  const yearMatches = (lp) => lp && (ignoreYearFilter || Number(lp.dateKey.slice(0, 4)) === year);

  const extractExtsFromText = (str) => {
    const matches = String(str || '').match(/\.(tsx?|jsx?|mjs|py|java|kt|go|rs|html|css|scss|vue|cs|cpp|sql|sh|ps1)\b/gi);
    if (!matches) return;
    for (const m of matches) {
      const lang = EXT_TO_LANG[m.toLowerCase()];
      if (lang) langsMap[lang] = (langsMap[lang] || 0) + 1;
    }
  };

  const trackSession = (sid, modelName = null, fallbackMs = null) => {
    if (!sid || typeof sid !== 'string') return;
    const ms = objectIdToMs(sid) || fallbackMs;
    if (!ms) return;
    const lp = toLocalParts(ms);
    if (!yearMatches(lp)) return;
    const isNew = !seenSessions.has(sid);
    seenSessions.add(sid);
    if (isNew) {
      recordTimestamp(lp, dailyMap, hourly, sid, earliestRef, latestRef);
      dailyMap[lp.dateKey].modelTurns += 4;
    }
    if (modelName) {
      if (!modelsMap[modelName]) modelsMap[modelName] = { turns: 0, tokens: 0, days: new Set() };
      modelsMap[modelName].turns += 1;
      modelsMap[modelName].days.add(lp.dateKey);
    }
  };

  const ingestSessionSelectedModel = (obj, fallbackMs) => {
    for (const [sid, modes] of Object.entries(obj || {})) {
      let picked = null;
      if (modes && typeof modes === 'object') {
        for (const [modeKey, cfg] of Object.entries(modes)) {
          if (modeKey.includes('solo')) soloAgentSessions++;
          const mn = cleanTraeModelName(cfg?.modelId || (typeof cfg === 'string' ? cfg : null));
          if (mn) picked = mn;
        }
      }
      trackSession(sid, picked || 'Auto', fallbackMs);
    }
  };

  const ingestInputHistory = (arr) => {
    if (!Array.isArray(arr)) return;
    userTurns += arr.length;
    for (const item of arr) {
      recordCatchphrases(item?.inputText || item?.text || '', catchCounts);
    }
  };

  const ingestChatStore = (cs, fallbackMs) => {
    const th = cs?.state?.turnsHeight || {};
    const turnKeys = Object.keys(th);
    chatStoreTurns += turnKeys.length;
    for (const tk of turnKeys) {
      const sid = tk.split('-')[0];
      trackSession(sid, null, fallbackMs);
    }
  };

  const ingestModelMap = (obj, fallbackMs) => {
    for (const [sid, modes] of Object.entries(obj || {})) {
      if (modes && typeof modes === 'object') {
        for (const val of Object.values(modes)) {
          const mn = cleanTraeModelName(typeof val === 'string' ? val : val?.modelId);
          trackSession(sid, mn || 'Auto', fallbackMs);
        }
      } else if (typeof modes === 'string') {
        trackSession(sid, cleanTraeModelName(modes) || 'Auto', fallbackMs);
      }
    }
  };

  const ingestAgentMap = (obj, fallbackMs) => {
    for (const [sid, agentType] of Object.entries(obj || {})) {
      if (String(agentType).includes('solo')) soloAgentSessions++;
      trackSession(sid, null, fallbackMs);
    }
  };

  // Pure-JS fallback for Node < 22.5 or locked/unreadable SQLite files (reads plain UTF-8 JSON embedded inside state.vscdb)
  const scanVscdbPureJs = (dbPath, fallbackMs) => {
    try {
      const st = fs.statSync(dbPath);
      if (st.size > 30 * 1024 * 1024) return;
      const raw = fs.readFileSync(dbPath, 'utf8');

      for (const obj of extractBalancedJsonAfter(raw, 'session_selected_model', 12)) {
        ingestSessionSelectedModel(obj, fallbackMs);
      }
      for (const obj of extractBalancedJsonAfter(raw, 'sessionRelation:modelMap', 12)) {
        ingestModelMap(obj, fallbackMs);
      }
      for (const obj of extractBalancedJsonAfter(raw, 'icube_session_agent_map', 6)) {
        ingestAgentMap(obj, fallbackMs);
      }
      for (const arr of extractBalancedJsonAfter(raw, 'icube-ai-agent-storage-input-history', 6)) {
        ingestInputHistory(arr);
      }
      for (const cs of extractBalancedJsonAfter(raw, 'ChatStore', 6)) {
        ingestChatStore(cs, fallbackMs);
      }
      // Attachment meta keys and editor history for extensions & ObjectId sessions
      const attIds = raw.match(/revert:attachment-meta:v1:session:([0-9a-f]{24})/gi) || [];
      for (const m of attIds) {
        trackSession(m.split(':').pop(), null, fallbackMs);
      }
      const edIdx = raw.indexOf('memento/workbench.editors.files.textFileEditor');
      if (edIdx !== -1) extractExtsFromText(raw.slice(edIdx, edIdx + 32000));
    } catch {}
  };

  for (const root of roots) {
    // 1. Scan logs/YYYYMMDDTHHMMSS directories for exact active launch timestamps
    const logsDir = path.join(root, 'logs');
    if (fs.existsSync(logsDir)) {
      for (const name of fs.readdirSync(logsDir)) {
        const m = name.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/);
        if (!m) continue;
        const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+08:00`;
        const lp = toLocalParts(iso);
        if (!yearMatches(lp)) continue;
        launchCount++;
        recordTimestamp(lp, dailyMap, hourly, `launch-${name}`, earliestRef, latestRef);
      }
    }

    // 2. Scan ModularData/ai-agent filesystem session markers (ZERO SQLite needed — works on all Node versions!)
    const aiAgentDir = path.join(root, 'ModularData', 'ai-agent');
    if (fs.existsSync(aiAgentDir)) {
      const cmdDir = path.join(aiAgentDir, 'command-execution');
      if (fs.existsSync(cmdDir)) {
        try {
          const items = fs.readdirSync(cmdDir, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'sandbox-storage');
          cmdExecutions += items.length;
          for (const it of items) {
            try {
              const st = fs.statSync(path.join(cmdDir, it.name));
              const lp = toLocalParts(st.mtimeMs);
              if (yearMatches(lp)) recordTimestamp(lp, dailyMap, hourly, `cmd-${it.name}`, earliestRef, latestRef);
            } catch {}
          }
        } catch {}
      }

      for (const sub of ['snapshot', 'sandbox', 'inbox', 'work-mode-projects']) {
        const subDir = path.join(aiAgentDir, sub);
        if (!fs.existsSync(subDir)) continue;
        try {
          for (const entry of fs.readdirSync(subDir)) {
            const oidMatch = entry.match(/^([0-9a-f]{24})(?:[-.]|$)/i);
            if (oidMatch) trackSession(oidMatch[1], null, null);
          }
        } catch {}
      }
    }

    // 3. Scan globalStorage/state.vscdb (lock-safe SQLite, auto-falling back to pure-JS parser on Node < 22.5!)
    const gDb = path.join(root, 'User', 'globalStorage', 'state.vscdb');
    if (fs.existsSync(gDb)) {
      let gMtime = null;
      try { gMtime = fs.statSync(gDb).mtimeMs; } catch {}
      const ok = !forcePureJs && withReadOnlySqlite(gDb, (db) => {
        const smRows = db.prepare("SELECT value FROM ItemTable WHERE key LIKE '%session_selected_model%'").all();
        for (const r of smRows) {
          try { ingestSessionSelectedModel(JSON.parse(r.value), gMtime); } catch {}
        }
        const attRows = db.prepare("SELECT key, value FROM ItemTable WHERE key LIKE '%revert:attachment-meta:v1:session:%'").all();
        for (const r of attRows) {
          const sid = r.key.split(':').pop();
          trackSession(sid, null, gMtime);
          extractExtsFromText(r.value);
        }
      });
      if (!ok) scanVscdbPureJs(gDb, gMtime);
    }

    // 4. Scan all workspaceStorage/*/state.vscdb (lock-safe SQLite + pure-JS fallback!)
    const wsRoot = path.join(root, 'User', 'workspaceStorage');
    if (fs.existsSync(wsRoot)) {
      const dirs = fs.readdirSync(wsRoot, { withFileTypes: true }).filter((d) => d.isDirectory());
      for (const d of dirs) {
        seenWorkspaces.add(`${path.basename(root)}:${d.name}`);
        const dbp = path.join(wsRoot, d.name, 'state.vscdb');
        if (!fs.existsSync(dbp)) continue;
        let wsMtime = null;
        try { wsMtime = fs.statSync(dbp).mtimeMs; } catch {}
        const ok = !forcePureJs && withReadOnlySqlite(dbp, (db) => {
          const histRow = db.prepare("SELECT value FROM ItemTable WHERE key = 'icube-ai-agent-storage-input-history'").get();
          if (histRow?.value) {
            try { ingestInputHistory(JSON.parse(histRow.value)); } catch {}
          }
          const csRow = db.prepare("SELECT value FROM ItemTable WHERE key = 'ChatStore'").get();
          if (csRow?.value) {
            try { ingestChatStore(JSON.parse(csRow.value), wsMtime); } catch {}
          }
          const mmRows = db.prepare("SELECT value FROM ItemTable WHERE key LIKE '%sessionRelation:modelMap%'").all();
          for (const r of mmRows) {
            try { ingestModelMap(JSON.parse(r.value), wsMtime); } catch {}
          }
          const amRow = db.prepare("SELECT value FROM ItemTable WHERE key = 'icube_session_agent_map'").get();
          if (amRow?.value) {
            try { ingestAgentMap(JSON.parse(amRow.value), wsMtime); } catch {}
          }
          const edRow = db.prepare("SELECT value FROM ItemTable WHERE key = 'memento/workbench.editors.files.textFileEditor'").get();
          if (edRow?.value) extractExtsFromText(edRow.value);
        });
        if (!ok) scanVscdbPureJs(dbp, wsMtime);
      }
    }
  }

  // If the requested year had zero matched dated sessions/logs but TRAE directories exist, auto-retry across all years
  if (!ignoreYearFilter && seenSessions.size === 0 && launchCount === 0 && roots.length > 0) {
    return scanTrae(year, customDir, { ignoreYearFilter: true, forcePureJs });
  }

  // Conservative activity floor: even if state.vscdb is empty/locked, real launches/commands/workspaces never produce 0 tokens
  const activityFallbackTurns = launchCount > 0 || cmdExecutions > 0
    ? Math.max(launchCount * 2, cmdExecutions * 3, seenWorkspaces.size * 2)
    : 0;
  const effectiveUserTurns = Math.max(userTurns, seenSessions.size * 2, activityFallbackTurns);
  const effectiveModelTurns = Math.max(chatStoreTurns * 3, seenSessions.size * 6, effectiveUserTurns * 3);
  // TRAE encrypts raw cloud token ledger in database.db; derive conservative estimate from real local sessions & turns
  const estTotalTokens = effectiveModelTurns * 145000;
  const estCacheTokens = Math.round(estTotalTokens * 0.78);
  const estInputTokens = Math.round(estTotalTokens * 0.19);
  const estOutputTokens = estTotalTokens > 0 ? Math.max(1000, estTotalTokens - estCacheTokens - estInputTokens) : 0;

  // Distribute estimated tokens across active days proportionally to daily turns so Peak Day has consistent token stats
  const dayEntries = Object.values(dailyMap);
  const totalDayWeight = dayEntries.reduce((s, d) => s + Math.max(1, d.modelTurns || 0), 0) || 1;
  for (const d of dayEntries) {
    const w = Math.max(1, d.modelTurns || 0);
    d.tokens = Math.round((estTotalTokens * w) / totalDayWeight);
    if (!d.userTurns) d.userTurns = Math.max(1, Math.round(w / 2));
  }

  toolsMap['SOLO 智能体任务'] = Math.max(soloAgentSessions, seenSessions.size > 0 ? 1 : 0);
  toolsMap['代码编辑与检索'] = Math.max(effectiveModelTurns, Object.values(langsMap).reduce((s, v) => s + v, 0));
  if (cmdExecutions > 0) toolsMap['终端命令执行'] = cmdExecutions;

  const catchphrases = finalizeCatchphrases(catchCounts, userTurns);

  return buildGenericReport({
    agentId: 'trae',
    agentName: 'TRAE',
    landName: 'TRAE LAND',
    plan: 'TRAE Pro',
    year,
    dailyMap,
    hourly,
    totalTokens: estTotalTokens,
    inputTokens: estInputTokens,
    outputTokens: estOutputTokens,
    cacheTokens: estCacheTokens,
    userTurns: effectiveUserTurns,
    modelTurns: effectiveModelTurns,
    totalToolCalls: Object.values(toolsMap).reduce((s, v) => s + v, 0),
    mcpToolCalls: 0,
    subagentInvocations: soloAgentSessions,
    modelsMap,
    langsMap,
    toolsMap,
    subagents: soloAgentSessions > 0 ? [{ name: 'SOLO Agent', count: soloAgentSessions }] : [],
    catchphrases,
    projectsCount: seenWorkspaces.size,
    earliest: earliestRef.val || earliestRef.fallback,
    latestNight: latestRef.val,
  });
}

// =========================================================================
// DEDICATED CODEX SCANNER (SQLite state_5 + thread_history_1 + JSONL sessions/archived_sessions)
// =========================================================================
function scanCodex(year = 2026, customDir = null) {
  const codexRoot = customDir || process.env.CODEX_HOME || path.join(HOME, '.codex');
  const dailyMap = {};
  const hourly = new Array(24).fill(0);
  const modelsMap = {};
  const langsMap = {};
  const toolsMap = {};
  const catchCounts = Object.fromEntries(CATCHPHRASE_PATTERNS.map((p) => [p.label, 0]));
  const earliestRef = { val: null };
  const latestRef = { val: null };

  let totalTokens = 0, inputTokens = 0, outputTokens = 0, cacheTokens = 0;
  let userTurns = 0, modelTurns = 0, totalToolCalls = 0, subagentInvocations = 0, projectsCount = 0;
  const sqliteThreadIds = new Set();
  const seenWorkspaces = new Set();

  // 1. state_5.sqlite -> threads & projects (lock-safe!)
  const stateDb = path.join(codexRoot, 'state_5.sqlite');
  withReadOnlySqlite(stateDb, (db) => {
    const threads = db.prepare('SELECT id, created_at_ms, updated_at_ms, created_at, tokens_used, model, first_user_message, agent_role FROM threads').all();
    for (const th of threads) {
      const ms = th.created_at_ms || (th.created_at ? th.created_at * 1000 : null);
      const lp = ms ? toLocalParts(ms) : null;
      if (lp && Number(lp.dateKey.slice(0, 4)) !== year) continue;
      if (th.id) sqliteThreadIds.add(String(th.id));
      recordTimestamp(lp, dailyMap, hourly, th.id, earliestRef, latestRef);
      const tok = Number(th.tokens_used || 0);
      totalTokens += tok;
      cacheTokens += Math.round(tok * 0.72);
      inputTokens += Math.round(tok * 0.22);
      outputTokens += Math.max(0, tok - Math.round(tok * 0.72) - Math.round(tok * 0.22));
      if (lp) dailyMap[lp.dateKey].tokens += tok;
      if (th.model) {
        if (!modelsMap[th.model]) modelsMap[th.model] = { turns: 0, tokens: 0, days: new Set() };
        modelsMap[th.model].turns++;
        modelsMap[th.model].tokens += tok;
        if (lp) modelsMap[th.model].days.add(lp.dateKey);
      }
      if (th.agent_role && th.agent_role !== 'default') subagentInvocations++;
      if (th.first_user_message) {
        recordCatchphrases(th.first_user_message, catchCounts);
      }
    }
    try {
      projectsCount = db.prepare('SELECT count(*) as c FROM projects').get().c || 0;
    } catch {}
  });

  // 2. thread_history_1.sqlite -> thread_turns & thread_items (lock-safe!)
  const histDb = path.join(codexRoot, 'thread_history_1.sqlite');
  withReadOnlySqlite(histDb, (db) => {
    const turns = db.prepare('SELECT thread_id, started_at, duration_ms FROM thread_turns').all();
    for (const t of turns) {
      const ms = t.started_at ? (t.started_at > 1e12 ? t.started_at : t.started_at * 1000) : null;
      const lp = ms ? toLocalParts(ms) : null;
      if (lp && Number(lp.dateKey.slice(0, 4)) !== year) continue;
      userTurns++;
      modelTurns++;
      recordTimestamp(lp, dailyMap, hourly, t.thread_id, earliestRef, latestRef);
      if (lp) {
        dailyMap[lp.dateKey].userTurns++;
        dailyMap[lp.dateKey].modelTurns++;
        dailyMap[lp.dateKey].durationMs += Number(t.duration_ms || 0);
      }
    }
    const items = db.prepare('SELECT item_type FROM thread_items').all();
    for (const it of items) {
      const tp = String(it.item_type || '');
      if (tp && !/^(user|agent)_?message$/i.test(tp)) {
        totalToolCalls++;
        toolsMap[tp] = (toolsMap[tp] || 0) + 1;
      }
    }
  });

  // 3. Scan Codex CLI JSONL rollouts in sessions/ and archived_sessions/ (aligns with tokscale codex.rs!)
  const jsonlDirs = [path.join(codexRoot, 'sessions'), path.join(codexRoot, 'archived_sessions')].filter((d) => fs.existsSync(d));
  const rolloutFiles = jsonlDirs.flatMap((d) => walkJsonl(d, 400)).slice(0, 600);
  const seenRolloutIds = new Set();

  for (const file of rolloutFiles) {
    let lines;
    try { lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean); } catch { continue; }
    let sessionId = path.basename(file, '.jsonl');
    let currentModel = null;
    let prevTotal = { input: 0, output: 0, cache: 0 };
    let skipTokensForSession = false;

    for (const line of lines) {
      let entry;
      try { entry = JSON.parse(line); } catch { continue; }
      const p = entry.payload || {};
      const eType = entry.type || '';
      const pType = p.type || '';

      if (eType === 'session_meta') {
        if (p.id) sessionId = String(p.id);
        if (p.cwd) seenWorkspaces.add(p.cwd);
        if (p.source?.subagent || p.thread_source === 'subagent' || p.thread_source === 'guardian_review') {
          subagentInvocations++;
        }
        if (sqliteThreadIds.has(sessionId) || seenRolloutIds.has(sessionId)) {
          skipTokensForSession = true;
        }
        seenRolloutIds.add(sessionId);
        continue;
      }

      const lp = entry.timestamp ? toLocalParts(entry.timestamp) : null;
      if (lp && Number(lp.dateKey.slice(0, 4)) !== year) continue;

      if (eType === 'turn_context') {
        const m = p.model || p.model_name || p.model_info?.slug;
        if (m) currentModel = String(m);
        continue;
      }

      if (eType === 'event_msg' && pType === 'user_message') {
        if (!skipTokensForSession) {
          userTurns++;
          recordTimestamp(lp, dailyMap, hourly, sessionId, earliestRef, latestRef);
          if (lp) dailyMap[lp.dateKey].userTurns++;
          const msgTxt = String(p.message || '');
          recordCatchphrases(msgTxt, catchCounts);
        }
        continue;
      }

      if (eType === 'response_item' && pType === 'function_call' && p.name) {
        if (!skipTokensForSession) {
          totalToolCalls++;
          toolsMap[p.name] = (toolsMap[p.name] || 0) + 1;
        }
        continue;
      }

      // Token accounting: event_msg token_count (last_token_usage OR total_token_usage delta) & token_usage_record
      if (!skipTokensForSession && ((eType === 'event_msg' && pType === 'token_count') || eType === 'token_usage_record')) {
        const info = p.info || {};
        const model = info.model || info.model_name || p.model || p.model_name || currentModel || 'codex';
        let deltaIn = 0, deltaOut = 0, deltaCache = 0;

        if (info.last_token_usage) {
          const u = info.last_token_usage;
          const rawIn = Number(u.input_tokens || 0);
          deltaCache = Number(u.cached_input_tokens ?? u.cache_read_input_tokens ?? 0);
          deltaIn = rawIn >= deltaCache ? rawIn - deltaCache : rawIn;
          deltaOut = Number(u.output_tokens || 0) + Number(u.reasoning_output_tokens || 0);
        } else if (info.total_token_usage) {
          const u = info.total_token_usage;
          const rawIn = Number(u.input_tokens || 0);
          const totCache = Number(u.cached_input_tokens ?? u.cache_read_input_tokens ?? 0);
          const totIn = rawIn >= totCache ? rawIn - totCache : rawIn;
          const totOut = Number(u.output_tokens || 0) + Number(u.reasoning_output_tokens || 0);
          deltaIn = Math.max(0, totIn - prevTotal.input);
          deltaCache = Math.max(0, totCache - prevTotal.cache);
          deltaOut = Math.max(0, totOut - prevTotal.output);
          prevTotal = { input: Math.max(prevTotal.input, totIn), output: Math.max(prevTotal.output, totOut), cache: Math.max(prevTotal.cache, totCache) };
        } else if (p.usage) {
          const u = p.usage;
          const rawIn = Number(u.input_tokens || 0);
          deltaCache = Number(u.cached_input_tokens ?? u.cache_read_input_tokens ?? 0);
          deltaIn = rawIn >= deltaCache ? rawIn - deltaCache : rawIn;
          deltaOut = Number(u.output_tokens || 0) + Number(u.reasoning_output_tokens || 0);
        }

        const stepTot = deltaIn + deltaOut + deltaCache;
        if (stepTot > 0) {
          modelTurns++;
          recordTimestamp(lp, dailyMap, hourly, sessionId, earliestRef, latestRef);
          inputTokens += deltaIn;
          outputTokens += deltaOut;
          cacheTokens += deltaCache;
          totalTokens += stepTot;
          if (lp) {
            dailyMap[lp.dateKey].modelTurns++;
            dailyMap[lp.dateKey].tokens += stepTot;
          }
          if (!modelsMap[model]) modelsMap[model] = { turns: 0, tokens: 0, days: new Set() };
          modelsMap[model].turns++;
          modelsMap[model].tokens += stepTot;
          if (lp) modelsMap[model].days.add(lp.dateKey);
        }
      }
    }
  }

  // 4. Supplement from session_index.jsonl
  const idxPath = path.join(codexRoot, 'session_index.jsonl');
  if (fs.existsSync(idxPath)) {
    for (const line of fs.readFileSync(idxPath, 'utf8').split(/\r?\n/).filter(Boolean)) {
      try {
        const o = JSON.parse(line);
        const lp = o.updated_at ? toLocalParts(o.updated_at) : null;
        if (lp && Number(lp.dateKey.slice(0, 4)) === year) {
          recordTimestamp(lp, dailyMap, hourly, o.id, earliestRef, latestRef);
        }
      } catch {}
    }
  }

  const catchphrases = finalizeCatchphrases(catchCounts, userTurns);

  return buildGenericReport({
    agentId: 'codex',
    agentName: 'Codex',
    landName: 'CODEX LAB PARK',
    plan: 'Codex',
    year,
    dailyMap,
    hourly,
    totalTokens,
    inputTokens,
    outputTokens,
    cacheTokens,
    userTurns: Math.max(userTurns, 1),
    modelTurns: Math.max(modelTurns, 1),
    totalToolCalls,
    mcpToolCalls: 0,
    subagentInvocations,
    modelsMap,
    langsMap,
    toolsMap,
    catchphrases,
    projectsCount: Math.max(projectsCount, seenWorkspaces.size, 1),
    earliest: earliestRef.val || earliestRef.fallback,
    latestNight: latestRef.val,
  });
}

// =========================================================================
// DEDICATED CLAUDE CODE SCANNER (aligns with ccusage & tokscale claudecode.rs)
// - Honors CLAUDE_CONFIG_DIR, ~/.claude, ~/.config/claude (projects/ + transcripts/)
// - Deduplicates streaming chunks by message.id + requestId
// - Counts cache_creation_input_tokens + cache_read_input_tokens + input + output
// - Skips subagents/**/journal.jsonl & tracks sidechain subagents
// =========================================================================
function scanClaude(year = 2026, customDir = null) {
  const roots = customDir
    ? [customDir]
    : [
        process.env.CLAUDE_CONFIG_DIR ? path.join(process.env.CLAUDE_CONFIG_DIR, 'projects') : null,
        process.env.CLAUDE_CONFIG_DIR ? path.join(process.env.CLAUDE_CONFIG_DIR, 'transcripts') : null,
        path.join(HOME, '.claude', 'projects'),
        path.join(HOME, '.claude', 'transcripts'),
        path.join(HOME, '.config', 'claude', 'projects'),
      ].filter((p) => p && fs.existsSync(p));

  const seenFiles = new Set();
  const files = [];
  for (const r of roots) {
    for (const f of walkJsonl(r, 500)) {
      const norm = process.platform === 'win32' ? f.toLowerCase() : f;
      if (seenFiles.has(norm)) continue;
      // Skip subagent workflow orchestration journals (not message transcripts)
      if (/[/\\]subagents[/\\].*journal\.jsonl$/i.test(f)) continue;
      seenFiles.add(norm);
      files.push(f);
    }
  }

  const dailyMap = {};
  const hourly = new Array(24).fill(0);
  const modelsMap = {};
  const toolsMap = {};
  const mcpServersMap = {};
  const langsMap = {};
  const catchCounts = Object.fromEntries(CATCHPHRASE_PATTERNS.map((p) => [p.label, 0]));
  const earliestRef = { val: null };
  const latestRef = { val: null };

  const dedupedUsage = new Map(); // key(msgId:reqId) -> { lp, convId, model, inp, out, cache, tot }
  let userTurns = 0, modelTurns = 0, totalToolCalls = 0, mcpToolCalls = 0, subagentInvocations = 0;
  const projectDirs = new Set();
  const seenSubagents = new Set();

  const extractExts = (str) => {
    const matches = String(str || '').match(/\.(tsx?|jsx?|mjs|py|java|kt|go|rs|html|css|scss|vue|cs|cpp|sql|sh|ps1)\b/gi);
    if (!matches) return;
    for (const m of matches) {
      const lang = EXT_TO_LANG[m.toLowerCase()];
      if (lang) langsMap[lang] = (langsMap[lang] || 0) + 1;
    }
  };

  for (const file of files) {
    projectDirs.add(path.dirname(file));
    const isSubagentFile = /[/\\]subagents[/\\]/i.test(file) || /^agent-/i.test(path.basename(file));
    if (isSubagentFile && !seenSubagents.has(file)) {
      seenSubagents.add(file);
      subagentInvocations++;
    }
    let lines;
    try { lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean); } catch { continue; }
    const fileConvId = path.basename(file, '.jsonl');
    let lineIdx = 0;
    for (const line of lines) {
      lineIdx++;
      let obj;
      try { obj = JSON.parse(line); } catch { continue; }
      const ts = obj.timestamp || obj.created_at || obj.createdAt;
      const lp = ts ? toLocalParts(ts) : null;
      if (lp && Number(lp.dateKey.slice(0, 4)) !== year) continue;

      const convId = obj.sessionId || fileConvId;
      if (obj.isSidechain && obj.agentId && !seenSubagents.has(obj.agentId)) {
        seenSubagents.add(obj.agentId);
        subagentInvocations++;
      }

      const role = obj.type || obj.role || obj.message?.role;
      if (role === 'user' || role === 'USER_INPUT') {
        if (!obj.isMeta) {
          userTurns++;
          recordTimestamp(lp, dailyMap, hourly, convId, earliestRef, latestRef);
          if (lp) dailyMap[lp.dateKey].userTurns++;
          const rawContent = obj.message?.content ?? obj.content;
          const txt = typeof rawContent === 'string'
            ? rawContent
            : Array.isArray(rawContent)
              ? rawContent.map((b) => (typeof b === 'string' ? b : b?.type === 'text' ? b.text || '' : '')).join(' ')
              : '';
          recordCatchphrases(txt, catchCounts);
        }
      } else if (role === 'assistant' || role === 'PLANNER_RESPONSE') {
        const usage = obj.message?.usage || obj.usage;
        const msgId = obj.message?.id || obj.uuid;
        const reqId = obj.requestId;
        const dedupKey = msgId && reqId ? `${msgId}:${reqId}` : msgId ? `${convId}:${msgId}` : `${file}:${lineIdx}`;

        if (usage && typeof usage === 'object') {
          const inp = Number(usage.input_tokens || 0);
          const out = Number(usage.output_tokens || 0);
          const cacheRead = Number(usage.cache_read_input_tokens || 0);
          const cacheCreate = Number(usage.cache_creation_input_tokens || 0);
          const cache = cacheRead + cacheCreate;
          const tot = inp + out + cache;
          const prev = dedupedUsage.get(dedupKey);
          if (!prev || tot >= prev.tot) {
            dedupedUsage.set(dedupKey, {
              lp,
              convId,
              model: obj.message?.model || obj.model || null,
              inp,
              out,
              cache,
              tot,
            });
          }
        } else {
          modelTurns++;
          recordTimestamp(lp, dailyMap, hourly, convId, earliestRef, latestRef);
          if (lp) dailyMap[lp.dateKey].modelTurns++;
        }

        const content = obj.message?.content;
        if (Array.isArray(content)) {
          for (const blk of content) {
            if (blk?.type === 'tool_use' && blk.name) {
              totalToolCalls++;
              toolsMap[blk.name] = (toolsMap[blk.name] || 0) + 1;
              if (blk.name.startsWith('mcp__') || blk.name.includes('mcp')) {
                mcpToolCalls++;
                const srv = blk.name.split('__')[1] || 'MCP';
                mcpServersMap[srv] = (mcpServersMap[srv] || 0) + 1;
              }
              if (blk.name === 'Task' || blk.name === 'Agent' || blk.name.includes('subagent')) subagentInvocations++;
              if (blk.input) extractExts(JSON.stringify(blk.input));
            }
          }
        }
      }
    }
  }

  let totalTokens = 0, inputTokens = 0, outputTokens = 0, cacheTokens = 0;
  for (const rec of dedupedUsage.values()) {
    modelTurns++;
    recordTimestamp(rec.lp, dailyMap, hourly, rec.convId, earliestRef, latestRef);
    inputTokens += rec.inp;
    outputTokens += rec.out;
    cacheTokens += rec.cache;
    totalTokens += rec.tot;
    if (rec.lp) {
      dailyMap[rec.lp.dateKey].modelTurns++;
      dailyMap[rec.lp.dateKey].tokens += rec.tot;
    }
    if (rec.model && rec.model !== '<synthetic>') {
      if (!modelsMap[rec.model]) modelsMap[rec.model] = { turns: 0, tokens: 0, days: new Set() };
      modelsMap[rec.model].turns++;
      modelsMap[rec.model].tokens += rec.tot;
      if (rec.lp) modelsMap[rec.model].days.add(rec.lp.dateKey);
    }
  }

  const catchphrases = finalizeCatchphrases(catchCounts, userTurns);

  const mcpServers = Object.entries(mcpServersMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  return buildGenericReport({
    agentId: 'claude',
    agentName: 'Claude Code',
    landName: 'CLAUDE VALLEY',
    plan: 'Claude Code',
    year,
    dailyMap,
    hourly,
    totalTokens,
    inputTokens,
    outputTokens,
    cacheTokens,
    userTurns,
    modelTurns,
    totalToolCalls,
    mcpToolCalls,
    subagentInvocations,
    modelsMap,
    langsMap,
    toolsMap,
    mcpServers,
    catchphrases,
    projectsCount: projectDirs.size,
    earliest: earliestRef.val || earliestRef.fallback,
    latestNight: latestRef.val,
  });
}

function scanJsonlAgent({ agentId, agentName, landName, baseDir, year = 2026 }) {
  const files = walkJsonl(baseDir, 400);
  const dailyMap = {};
  const hourly = new Array(24).fill(0);
  const modelsMap = {};
  const toolsMap = {};
  const langsMap = {};
  const earliestRef = { val: null };
  const latestRef = { val: null };
  let totalTokens = 0, inputTokens = 0, outputTokens = 0, cacheTokens = 0;
  let userTurns = 0, modelTurns = 0, totalToolCalls = 0, mcpToolCalls = 0, subagentInvocations = 0;

  for (const file of files) {
    let lines;
    try { lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean); } catch { continue; }
    const convId = path.basename(file, '.jsonl');
    for (const line of lines) {
      let obj;
      try { obj = JSON.parse(line); } catch { continue; }
      const ts = obj.timestamp || obj.created_at || obj.createdAt;
      const lp = ts ? toLocalParts(ts) : null;
      if (lp && Number(lp.dateKey.slice(0, 4)) !== year) continue;

      recordTimestamp(lp, dailyMap, hourly, convId, earliestRef, latestRef);

      const role = obj.type || obj.role || obj.message?.role;
      if (role === 'user' || role === 'USER_INPUT') {
        userTurns++;
        if (lp) dailyMap[lp.dateKey].userTurns++;
      } else if (role === 'assistant' || role === 'PLANNER_RESPONSE') {
        modelTurns++;
        if (lp) dailyMap[lp.dateKey].modelTurns++;
      }

      const usage = obj.message?.usage || obj.usage || obj;
      const inp = Number(usage.input_tokens || usage.prompt_tokens || 0);
      const out = Number(usage.output_tokens || usage.completion_tokens || 0);
      const cache = Number(usage.cache_read_input_tokens || usage.cache_read_tokens || usage.cached_tokens || 0);
      const tot = inp + out + cache;
      if (tot > 0) {
        inputTokens += inp;
        outputTokens += out;
        cacheTokens += cache;
        totalTokens += tot;
        if (lp) dailyMap[lp.dateKey].tokens += tot;
      }

      const model = obj.message?.model || obj.model;
      if (model && typeof model === 'string') {
        if (!modelsMap[model]) modelsMap[model] = { turns: 0, tokens: 0, days: new Set() };
        modelsMap[model].turns++;
        modelsMap[model].tokens += tot;
        if (lp) modelsMap[model].days.add(lp.dateKey);
      }

      const content = obj.message?.content;
      if (Array.isArray(content)) {
        for (const blk of content) {
          if (blk?.type === 'tool_use' && blk.name) {
            totalToolCalls++;
            toolsMap[blk.name] = (toolsMap[blk.name] || 0) + 1;
            if (blk.name.startsWith('mcp__') || blk.name.includes('mcp')) mcpToolCalls++;
            if (blk.name === 'Task' || blk.name.includes('subagent')) subagentInvocations++;
          }
        }
      }
    }
  }

  return buildGenericReport({
    agentId,
    agentName,
    landName,
    year,
    dailyMap,
    hourly,
    totalTokens,
    inputTokens,
    outputTokens,
    cacheTokens,
    userTurns,
    modelTurns,
    totalToolCalls,
    mcpToolCalls,
    subagentInvocations,
    modelsMap,
    langsMap,
    toolsMap,
    projectsCount: files.length > 0 ? Math.min(20, Math.ceil(files.length / 4)) : 0,
    earliest: earliestRef.val,
    latestNight: latestRef.val,
  });
}

// =========================================================================
// DEDICATED CURSOR SCANNER (globalStorage cursorDiskKV + workspaceStorage state.vscdb + pure-JS fallback)
// =========================================================================
function scanCursor(year = 2026, customDir = null) {
  const root = customDir || path.join(APPDATA, 'Cursor');
  const dailyMap = {};
  const hourly = new Array(24).fill(0);
  const modelsMap = {};
  const langsMap = {};
  const toolsMap = {};
  const catchCounts = Object.fromEntries(CATCHPHRASE_PATTERNS.map((p) => [p.label, 0]));
  const earliestRef = { val: null };
  const latestRef = { val: null };

  let userTurns = 0;
  let modelTurns = 0;
  let exactInputTokens = 0;
  let exactOutputTokens = 0;
  const seenWorkspaces = new Set();

  const extractExts = (str) => {
    const matches = String(str || '').match(/\.(tsx?|jsx?|mjs|py|java|kt|go|rs|html|css|scss|vue|cs|cpp|sql|sh|ps1)\b/gi);
    if (!matches) return;
    for (const m of matches) {
      const lang = EXT_TO_LANG[m.toLowerCase()];
      if (lang) langsMap[lang] = (langsMap[lang] || 0) + 1;
    }
  };

  // 1. Scan globalStorage/state.vscdb -> cursorDiskKV (bubbleId:* has real local tokenCount!)
  const gDb = path.join(root, 'User', 'globalStorage', 'state.vscdb');
  withReadOnlySqlite(gDb, (db) => {
    const hasDiskKv = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='cursorDiskKV'").get();
    if (!hasDiskKv) return;
    const bubbles = db.prepare("SELECT key, value FROM cursorDiskKV WHERE key LIKE 'bubbleId:%' LIMIT 5000").all();
    for (const row of bubbles) {
      if (!row?.value) continue;
      try {
        const b = JSON.parse(row.value);
        const ts = b.createdAt || b.timestamp;
        const lp = ts ? toLocalParts(ts) : null;
        if (lp && Number(lp.dateKey.slice(0, 4)) !== year) continue;
        const convId = String(row.key).split(':')[1] || 'cursor';
        if (lp) recordTimestamp(lp, dailyMap, hourly, convId, earliestRef, latestRef);
        const tc = b.tokenCount;
        if (tc && typeof tc === 'object') {
          const inp = Number(tc.inputTokens || 0);
          const out = Number(tc.outputTokens || 0);
          const tot = inp + out;
          if (tot > 0) {
            exactInputTokens += inp;
            exactOutputTokens += out;
            modelTurns++;
            if (lp) {
              dailyMap[lp.dateKey].modelTurns++;
              dailyMap[lp.dateKey].tokens += tot;
            }
            const mName = b.modelInfo?.modelName || b.modelName || b.model;
            if (mName) {
              if (!modelsMap[mName]) modelsMap[mName] = { turns: 0, tokens: 0, days: new Set() };
              modelsMap[mName].turns++;
              modelsMap[mName].tokens += tot;
              if (lp) modelsMap[mName].days.add(lp.dateKey);
            }
          }
        }
      } catch {}
    }
  });

  // 2. Scan workspaceStorage/*/state.vscdb (lock-safe SQLite + pure-JS fallback!)
  const wsRoot = path.join(root, 'User', 'workspaceStorage');
  if (fs.existsSync(wsRoot)) {
    const dirs = fs.readdirSync(wsRoot, { withFileTypes: true }).filter((d) => d.isDirectory());
    for (const d of dirs) {
      seenWorkspaces.add(d.name);
      const dbp = path.join(wsRoot, d.name, 'state.vscdb');
      if (!fs.existsSync(dbp)) continue;
      let statMtime = null;
      try {
        statMtime = fs.statSync(dbp).mtimeMs;
        const lpStat = toLocalParts(statMtime);
        if (lpStat && Number(lpStat.dateKey.slice(0, 4)) === year) {
          recordTimestamp(lpStat, dailyMap, hourly, d.name, earliestRef, latestRef);
        }
      } catch {}

      const ingestPrompts = (arr) => {
        if (!Array.isArray(arr)) return;
        userTurns += arr.length;
        modelTurns += arr.length * 2;
        for (const item of arr) {
          recordCatchphrases(item?.text || '', catchCounts);
        }
      };
      const ingestComposers = (cd) => {
        const list = cd?.allComposers || [];
        for (const c of list) {
          const ts = c.createdAt || c.lastUpdatedAt || statMtime;
          const lp = ts ? toLocalParts(ts) : null;
          if (lp && Number(lp.dateKey.slice(0, 4)) === year) {
            recordTimestamp(lp, dailyMap, hourly, c.composerId || d.name, earliestRef, latestRef);
            dailyMap[lp.dateKey].userTurns += 2;
            dailyMap[lp.dateKey].modelTurns += 5;
            modelTurns += 5;
          }
        }
      };

      const ok = withReadOnlySqlite(dbp, (db) => {
        const promptRow = db.prepare("SELECT value FROM ItemTable WHERE key = 'aiService.prompts'").get();
        if (promptRow?.value) {
          try { ingestPrompts(JSON.parse(promptRow.value)); } catch {}
        }
        const compRow = db.prepare("SELECT value FROM ItemTable WHERE key = 'composer.composerData'").get();
        if (compRow?.value) {
          try { ingestComposers(JSON.parse(compRow.value)); } catch {}
        }
        const edRow = db.prepare("SELECT value FROM ItemTable WHERE key = 'memento/workbench.editors.files.textFileEditor'").get();
        if (edRow?.value) extractExts(edRow.value);
      });

      if (!ok) {
        try {
          if (fs.statSync(dbp).size <= 20 * 1024 * 1024) {
            const raw = fs.readFileSync(dbp, 'utf8');
            for (const arr of extractBalancedJsonAfter(raw, 'aiService.prompts', 4)) ingestPrompts(arr);
            for (const cd of extractBalancedJsonAfter(raw, 'composer.composerData', 4)) ingestComposers(cd);
            const edIdx = raw.indexOf('memento/workbench.editors.files.textFileEditor');
            if (edIdx !== -1) extractExts(raw.slice(edIdx, edIdx + 32000));
          }
        } catch {}
      }
    }
  }

  const exactTotal = exactInputTokens + exactOutputTokens;
  const effectiveModelTurns = Math.max(modelTurns, userTurns * 2, seenWorkspaces.size * 4);
  const finalTotalTokens = exactTotal > 0 ? exactTotal : effectiveModelTurns * 140000;
  const finalCacheTokens = exactTotal > 0 ? 0 : Math.round(finalTotalTokens * 0.75);
  const finalInputTokens = exactTotal > 0 ? exactInputTokens : Math.round(finalTotalTokens * 0.20);
  const finalOutputTokens = exactTotal > 0 ? exactOutputTokens : Math.max(1000, finalTotalTokens - finalCacheTokens - finalInputTokens);

  if (exactTotal === 0) {
    const dayEntries = Object.values(dailyMap);
    const totalDayWeight = dayEntries.reduce((s, d) => s + Math.max(1, d.modelTurns || 0), 0) || 1;
    for (const d of dayEntries) {
      const w = Math.max(1, d.modelTurns || 0);
      d.tokens = Math.round((finalTotalTokens * w) / totalDayWeight);
    }
  }

  toolsMap['Cursor Composer'] = Math.max(1, effectiveModelTurns);
  const catchphrases = finalizeCatchphrases(catchCounts, userTurns);

  return buildGenericReport({
    agentId: 'cursor',
    agentName: 'Cursor',
    landName: 'CURSOR CITY',
    plan: 'Cursor Pro',
    year,
    dailyMap,
    hourly,
    totalTokens: finalTotalTokens,
    inputTokens: finalInputTokens,
    outputTokens: finalOutputTokens,
    cacheTokens: finalCacheTokens,
    userTurns: Math.max(userTurns, 1),
    modelTurns: Math.max(effectiveModelTurns, 1),
    totalToolCalls: effectiveModelTurns,
    mcpToolCalls: 0,
    subagentInvocations: 0,
    modelsMap,
    langsMap,
    toolsMap,
    catchphrases,
    projectsCount: seenWorkspaces.size,
    earliest: earliestRef.val || earliestRef.fallback,
    latestNight: latestRef.val,
  });
}

// =========================================================================
// DEDICATED GEMINI CLI SCANNER ($GEMINI_CLI_HOME/tmp & ~/.gemini/tmp: chats/*.json + session-*.jsonl)
// =========================================================================
function scanGeminiCli(year = 2026, customDir = null) {
  const baseDirs = customDir
    ? [customDir]
    : [
        process.env.GEMINI_CLI_HOME ? path.join(process.env.GEMINI_CLI_HOME, 'tmp') : null,
        path.join(HOME, '.gemini', 'tmp'),
      ].filter((p) => p && fs.existsSync(p));

  const dailyMap = {};
  const hourly = new Array(24).fill(0);
  const modelsMap = {};
  const langsMap = {};
  const toolsMap = {};
  const earliestRef = { val: null };
  const latestRef = { val: null };
  let totalTokens = 0, inputTokens = 0, outputTokens = 0, cacheTokens = 0;
  let userTurns = 0, modelTurns = 0, totalToolCalls = 0;
  const projects = new Set();

  const ingestGeminiTokens = (tok, lp, model) => {
    if (!tok || typeof tok !== 'object') return;
    const inp = Number(tok.input ?? tok.prompt ?? tok.input_tokens ?? tok.prompt_tokens ?? tok.promptTokenCount ?? 0);
    const out = Number(tok.output ?? tok.candidates ?? tok.output_tokens ?? tok.completion_tokens ?? tok.candidatesTokenCount ?? 0);
    const cac = Number(tok.cached ?? tok.cached_tokens ?? tok.cachedContentTokenCount ?? 0);
    const thoughts = Number(tok.thoughts ?? tok.reasoning ?? tok.thoughts_tokens ?? 0);
    const toolTok = Number(tok.tool ?? tok.tool_tokens ?? 0);
    const sum = inp + out + cac + thoughts + toolTok;
    const tot = Number(tok.total ?? tok.totalTokenCount ?? tok.total_tokens ?? sum) || sum;
    if (tot <= 0) return;
    inputTokens += inp;
    outputTokens += out + thoughts + toolTok;
    cacheTokens += cac;
    totalTokens += tot;
    if (lp) dailyMap[lp.dateKey].tokens += tot;
    if (model) {
      if (!modelsMap[model]) modelsMap[model] = { turns: 0, tokens: 0, days: new Set() };
      modelsMap[model].turns++;
      modelsMap[model].tokens += tot;
      if (lp) modelsMap[model].days.add(lp.dateKey);
    }
  };

  for (const baseDir of baseDirs) {
    const stack = [baseDir];
    let scanned = 0;
    while (stack.length && scanned < 500) {
      const cur = stack.pop();
      let entries;
      try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch { continue; }
      for (const e of entries) {
        const full = path.join(cur, e.name);
        if (e.isDirectory()) {
          stack.push(full);
        } else if (e.name.endsWith('.json') && (cur.toLowerCase().includes('chat') || e.name.startsWith('session-'))) {
          scanned++;
          projects.add(path.dirname(cur));
          try {
            const data = JSON.parse(fs.readFileSync(full, 'utf8'));
            const msgs = Array.isArray(data?.messages) ? data.messages : [];
            const convId = data?.sessionId || e.name;
            for (const m of msgs) {
              const lp = m.timestamp ? toLocalParts(m.timestamp) : null;
              if (lp && Number(lp.dateKey.slice(0, 4)) !== year) continue;
              recordTimestamp(lp, dailyMap, hourly, convId, earliestRef, latestRef);
              if (m.type === 'user') {
                userTurns++;
                if (lp) dailyMap[lp.dateKey].userTurns++;
              } else {
                modelTurns++;
                if (lp) dailyMap[lp.dateKey].modelTurns++;
                ingestGeminiTokens(m.tokens, lp, m.model);
                for (const tc of m.toolCalls || []) {
                  totalToolCalls++;
                  const tn = tc.name || 'tool';
                  toolsMap[tn] = (toolsMap[tn] || 0) + 1;
                }
              }
            }
          } catch {}
        } else if (e.name.endsWith('.jsonl')) {
          scanned++;
          projects.add(path.dirname(cur));
          try {
            const fallbackLp = toLocalParts(fs.statSync(full).mtimeMs);
            let convId = path.basename(e.name, '.jsonl');
            let curModel = null;
            for (const line of fs.readFileSync(full, 'utf8').split(/\r?\n/).filter(Boolean)) {
              let o;
              try { o = JSON.parse(line); } catch { continue; }
              if (o.session_id || o.sessionId) convId = o.session_id || o.sessionId;
              if (o.model) curModel = o.model;
              const lp = o.timestamp ? toLocalParts(o.timestamp) : fallbackLp;
              if (lp && Number(lp.dateKey.slice(0, 4)) !== year) continue;
              recordTimestamp(lp, dailyMap, hourly, convId, earliestRef, latestRef);
              if (o.type === 'user' || o.role === 'user') {
                userTurns++;
                if (lp) dailyMap[lp.dateKey].userTurns++;
              } else if (o.tokens || o.usage || o.stats) {
                modelTurns++;
                if (lp) dailyMap[lp.dateKey].modelTurns++;
                ingestGeminiTokens(o.tokens || o.usage || o.stats, lp, o.model || curModel);
              }
            }
          } catch {}
        }
      }
    }
  }

  return buildGenericReport({
    agentId: 'gemini',
    agentName: 'Gemini CLI',
    landName: 'GEMINI SKYPARK',
    plan: 'Gemini CLI',
    year,
    dailyMap,
    hourly,
    totalTokens,
    inputTokens,
    outputTokens,
    cacheTokens,
    userTurns,
    modelTurns,
    totalToolCalls,
    mcpToolCalls: 0,
    subagentInvocations: 0,
    modelsMap,
    langsMap,
    toolsMap,
    projectsCount: projects.size,
    earliest: earliestRef.val || earliestRef.fallback,
    latestNight: latestRef.val,
  });
}

// =========================================================================
// DEDICATED WORKBUDDY SCANNER (~/.workbuddy: projects JSONL + workbuddy.db + usage-log.json)
// =========================================================================
function scanWorkBuddy(year = 2026, customDir = null) {
  const roots = customDir
    ? [customDir]
    : [
        process.env.WORKBUDDY_HOME,
        path.join(HOME, '.workbuddy'),
        path.join(HOME, '.codebuddy'),
      ].filter((p) => p && fs.existsSync(p));

  const dailyMap = {};
  const hourly = new Array(24).fill(0);
  const modelsMap = {};
  const langsMap = {};
  const officeMap = {};
  const toolsMap = {};
  const mcpServersMap = {};
  const catchCounts = Object.fromEntries(CATCHPHRASE_PATTERNS.map((p) => [p.label, 0]));
  const earliestRef = { val: null };
  const latestRef = { val: null };

  let totalTokens = 0, inputTokens = 0, outputTokens = 0, cacheTokens = 0;
  let userTurns = 0, modelTurns = 0, totalToolCalls = 0, mcpToolCalls = 0, subagentInvocations = 0;
  const projectDirs = new Set();
  const seenSessionUsage = new Map();

  const extractExts = (str) => extractFileDomains(str, langsMap, officeMap);

  for (const root of roots) {
    // 1. Scan projects/**/*.jsonl (primary real token, tool, model, and timestamp log)
    const projRoot = path.join(root, 'projects');
    const jsonlFiles = walkJsonl(projRoot, 400);
    for (const file of jsonlFiles) {
      projectDirs.add(path.dirname(file));
      const convId = path.basename(file, '.jsonl');
      let lines;
      try { lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean); } catch { continue; }
      for (const line of lines) {
        let o;
        try { o = JSON.parse(line); } catch { continue; }
        const ts = o.timestamp || o.created_at || o.createdAt;
        const lp = ts ? toLocalParts(ts) : null;
        if (lp && Number(lp.dateKey.slice(0, 4)) !== year) continue;

        const sid = o.sessionId || convId;
        if (lp && (o.type === 'message' || o.type === 'function_call' || o.type === 'reasoning')) {
          recordTimestamp(lp, dailyMap, hourly, sid, earliestRef, latestRef);
        }

        if (o.type === 'message' && o.role === 'user') {
          userTurns++;
          if (lp) dailyMap[lp.dateKey].userTurns++;
          // Extract ONLY real human query inside <user_query>, stripping <system-reminder> prompt blocks!
          const txt = typeof o.content === 'string'
            ? o.content
            : Array.isArray(o.content)
              ? o.content.map((b) => (typeof b === 'string' ? b : b?.text || '')).join('\n')
              : '';
          recordCatchphrases(txt, catchCounts);
        } else if ((o.type === 'message' && o.role === 'assistant') || o.type === 'function_call') {
          modelTurns++;
          if (lp) dailyMap[lp.dateKey].modelTurns++;
        }

        if (o.type === 'function_call') {
          totalToolCalls++;
          const fn = o.name || o.function?.name || 'tool';
          toolsMap[fn] = (toolsMap[fn] || 0) + 1;
          if (/^mcp[_-]/i.test(fn) || fn.includes('mcp')) {
            mcpToolCalls++;
            const srv = fn.split(/[_-]/)[1] || 'MCP';
            mcpServersMap[srv] = (mcpServersMap[srv] || 0) + 1;
          }
          if (fn === 'Task' || fn === 'TaskCreate' || /subagent|spawn_agent/i.test(fn)) {
            subagentInvocations++;
          }
          if (o.arguments) extractExts(typeof o.arguments === 'string' ? o.arguments : JSON.stringify(o.arguments));
        }

        const usage = o.message?.usage || o.usage || o.providerData?.rawUsage;
        let stepTot = 0;
        if (usage && typeof usage === 'object') {
          const rawInp = Number(usage.input_tokens ?? usage.prompt_tokens ?? 0);
          const out = Number(usage.output_tokens ?? usage.completion_tokens ?? 0);
          const cac = Number(usage.cache_read_input_tokens ?? usage.prompt_cache_hit_tokens ?? usage.cached_tokens ?? 0);
          // WorkBuddy's input_tokens / prompt_tokens already includes cached hit tokens when total_tokens == rawInp + out
          const nonCacheInp = rawInp >= cac && Number(usage.total_tokens || 0) <= rawInp + out + 10 ? rawInp - cac : rawInp;
          stepTot = Number(usage.total_tokens || nonCacheInp + cac + out);
          if (stepTot > 0) {
            inputTokens += Math.max(0, nonCacheInp);
            outputTokens += out;
            cacheTokens += cac;
            totalTokens += stepTot;
            if (lp) dailyMap[lp.dateKey].tokens += stepTot;
          }
        }

        const rawModel = [
          o.providerData?.model,
          o.providerData?.modelId,
          o.providerData?.modelName,
          o.providerData?.requestModelId,
          o.model,
          o.message?.model,
        ].find((m) => typeof m === 'string' && m.trim() && m.trim().toLowerCase() !== 'auto');
        if (rawModel) {
          if (!modelsMap[rawModel]) modelsMap[rawModel] = { turns: 0, tokens: 0, days: new Set() };
          modelsMap[rawModel].turns++;
          modelsMap[rawModel].tokens += stepTot;
          if (lp) modelsMap[rawModel].days.add(lp.dateKey);
        }
      }
    }

    // 2. Read workbuddy.db (lock-safe read-only SQLite: sessions & session_usage metadata only)
    const dbPath = path.join(root, 'workbuddy.db');
    withReadOnlySqlite(dbPath, (db) => {
      try {
        const rows = db.prepare('SELECT id, created_at, updated_at, model, is_background_automation FROM sessions').all();
        for (const r of rows) {
          const ms = r.created_at > 1e12 ? r.created_at : r.created_at * 1000;
          const lp = ms ? toLocalParts(ms) : null;
          if (lp && Number(lp.dateKey.slice(0, 4)) === year) {
            recordTimestamp(lp, dailyMap, hourly, r.id, earliestRef, latestRef);
            if (r.is_background_automation) subagentInvocations++;
            if (r.model && r.model.toLowerCase() !== 'auto') {
              if (!modelsMap[r.model]) modelsMap[r.model] = { turns: 0, tokens: 0, days: new Set() };
              modelsMap[r.model].turns++;
              modelsMap[r.model].days.add(lp.dateKey);
            }
          }
        }
      } catch {}
      try {
        const uRows = db.prepare('SELECT session_id, used, updated_at FROM session_usage').all();
        for (const u of uRows) {
          seenSessionUsage.set(u.session_id, Number(u.used || 0));
        }
      } catch {}
    });

    // 3. Read usage-log.json (activeDays, skills & mcps counters)
    const uLogPath = path.join(root, 'usage-log.json');
    if (fs.existsSync(uLogPath)) {
      try {
        const uLog = JSON.parse(fs.readFileSync(uLogPath, 'utf8'));
        if (Array.isArray(uLog?.activeDays)) {
          for (const dk of uLog.activeDays) {
            if (typeof dk === 'string' && dk.startsWith(`${year}-`) && !dailyMap[dk]) {
              dailyMap[dk] = { userTurns: 1, modelTurns: 2, tokens: 0, convs: new Set([`day-${dk}`]), durationMs: 0, timestamps: [] };
            }
          }
        }
        if (uLog?.skills && typeof uLog.skills === 'object') {
          for (const [k, v] of Object.entries(uLog.skills)) {
            const cnt = typeof v === 'number' ? v : Number(v?.count || 1);
            const lk = String(k).toLowerCase();
            if (/word|doc|文档|markdown/.test(lk)) officeMap['文档写作'] = (officeMap['文档写作'] || 0) + cnt * 3;
            else if (/excel|sheet|表格|csv/.test(lk)) officeMap['数据表格'] = (officeMap['数据表格'] || 0) + cnt * 3;
            else if (/ppt|slide|演示/.test(lk)) officeMap['演示 PPT'] = (officeMap['演示 PPT'] || 0) + cnt * 3;
            else if (/pdf/.test(lk)) officeMap['PDF 研读'] = (officeMap['PDF 研读'] || 0) + cnt * 3;
            else if (/office|tencent-docs|feishu|notion|hot|资讯|调研|搜索/.test(lk)) officeMap['办公协同与调研'] = (officeMap['办公协同与调研'] || 0) + cnt * 3;
            if (OFFICE_SIGNAL_RE.test(k)) toolsMap[k] = (toolsMap[k] || 0) + cnt;
          }
        }
        if (uLog?.mcps && typeof uLog.mcps === 'object') {
          for (const [k, v] of Object.entries(uLog.mcps)) {
            const cnt = typeof v === 'number' ? v : Number(v?.count || 1);
            mcpServersMap[k] = (mcpServersMap[k] || 0) + cnt;
            mcpToolCalls += cnt;
          }
        }
      } catch {}
    }
  }

  // Fallback to session_usage sum if JSONL files were pruned
  if (totalTokens === 0 && seenSessionUsage.size > 0) {
    totalTokens = [...seenSessionUsage.values()].reduce((s, v) => s + v, 0);
    cacheTokens = Math.round(totalTokens * 0.65);
    inputTokens = Math.round(totalTokens * 0.25);
    outputTokens = Math.max(0, totalTokens - cacheTokens - inputTokens);
  }

  const catchphrases = finalizeCatchphrases(catchCounts, userTurns);

  const mcpServers = Object.entries(mcpServersMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  return buildGenericReport({
    agentId: 'workbuddy',
    agentName: 'WorkBuddy',
    landName: 'WORKBUDDY LAND',
    plan: 'WorkBuddy',
    year,
    dailyMap,
    hourly,
    totalTokens,
    inputTokens,
    outputTokens,
    cacheTokens,
    userTurns: Math.max(userTurns, 1),
    modelTurns: Math.max(modelTurns, 1),
    totalToolCalls,
    mcpToolCalls,
    subagentInvocations,
    modelsMap,
    langsMap,
    officeMap,
    toolsMap,
    mcpServers,
    catchphrases,
    projectsCount: Math.max(projectDirs.size, Object.keys(dailyMap).length > 0 ? 1 : 0),
    earliest: earliestRef.val || earliestRef.fallback,
    latestNight: latestRef.val,
  });
}

// =========================================================================
// DEDICATED KIMI CODE CLI SCANNER (~/.kimi-code / ~/.kimi: wire.jsonl + state.json + SQLite)
// =========================================================================
function scanKimi(year = 2026, customDir = null) {
  const roots = customDir
    ? [customDir]
    : [
        process.env.KIMI_CODE_HOME,
        process.env.KIMI_HOME,
        path.join(HOME, '.kimi-code'),
        path.join(HOME, '.kimi'),
      ].filter((p) => p && fs.existsSync(p));

  const dailyMap = {};
  const hourly = new Array(24).fill(0);
  const modelsMap = {};
  const langsMap = {};
  const toolsMap = {};
  const mcpServersMap = {};
  const catchCounts = Object.fromEntries(CATCHPHRASE_PATTERNS.map((p) => [p.label, 0]));
  const earliestRef = { val: null };
  const latestRef = { val: null };

  let totalTokens = 0, inputTokens = 0, outputTokens = 0, cacheTokens = 0;
  let userTurns = 0, modelTurns = 0, totalToolCalls = 0, mcpToolCalls = 0, subagentInvocations = 0;
  let defaultModel = null;
  const workspaces = new Set();

  const extractExts = (str) => {
    const matches = String(str || '').match(/\.(tsx?|jsx?|mjs|py|java|kt|go|rs|html|css|scss|vue|cs|cpp|sql|sh|ps1)\b/gi);
    if (!matches) return;
    for (const m of matches) {
      const lang = EXT_TO_LANG[m.toLowerCase()];
      if (lang) langsMap[lang] = (langsMap[lang] || 0) + 1;
    }
  };

  for (const root of roots) {
    // Optional default model hint from config.toml (reads ONLY model = "..." line, never API keys!)
    const cfgPath = path.join(root, 'config.toml');
    if (fs.existsSync(cfgPath)) {
      try {
        const mMatch = fs.readFileSync(cfgPath, 'utf8').match(/^\s*(?:default_model|model)\s*=\s*["']([^"']+)["']/m);
        if (mMatch?.[1]) defaultModel = mMatch[1].trim();
      } catch {}
    }

    // 1. Walk sessions/**/wire.jsonl and any *.jsonl under sessions/
    const sessRoot = path.join(root, 'sessions');
    const jsonlFiles = walkJsonl(sessRoot, 500);
    const seenSubagentDirs = new Set();

    for (const file of jsonlFiles) {
      const rel = file.slice(root.length + 1).replace(/\\/g, '/');
      const parts = rel.split('/');
      if (parts[0] === 'sessions' && parts[1]) workspaces.add(parts[1]);
      const convId = parts[2] || path.basename(file, '.jsonl');

      // Subagent wire stream: sessions/<workDirKey>/<sessionId>/agents/<subagentId>/wire.jsonl
      const subMatch = rel.match(/\/agents\/([^/]+)\/wire\.jsonl$/i);
      if (subMatch && subMatch[1] !== 'main') {
        const subKey = `${convId}:${subMatch[1]}`;
        if (!seenSubagentDirs.has(subKey)) {
          seenSubagentDirs.add(subKey);
          subagentInvocations++;
        }
      }

      let fallbackLp = null;
      try { fallbackLp = toLocalParts(fs.statSync(file).mtimeMs); } catch {}

      let lines;
      try { lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean); } catch { continue; }
      let latestRequestModel = null;
      const normalizeKimiModel = (raw) => {
        if (!raw || typeof raw !== 'string') return null;
        const m = raw.trim().replace(/^kimi-code\//, '').trim();
        if (!m || (m.startsWith('__') && m.endsWith('__'))) return null;
        return m;
      };
      // Also check legacy ~/.kimi/config.json if config.toml wasn't present
      if (!defaultModel) {
        const jsonCfg = path.join(root, 'config.json');
        if (fs.existsSync(jsonCfg)) {
          try {
            const parsed = JSON.parse(fs.readFileSync(jsonCfg, 'utf8'));
            if (parsed?.model) defaultModel = normalizeKimiModel(parsed.model);
          } catch {}
        }
      }

      for (const line of lines) {
        let obj;
        try { obj = JSON.parse(line); } catch { continue; }
        if (obj.type === 'metadata') continue;

        const wireMsg = obj.message && typeof obj.message === 'object' ? obj.message : null;
        const payload = wireMsg?.payload || obj.payload || obj.data || obj.params || wireMsg || obj;
        const tsRaw = obj.time || obj.timestamp || obj.created_at || obj.ts || payload?.timestamp || payload?.created_at;
        const tsMs = typeof tsRaw === 'number' ? (tsRaw > 1e12 ? tsRaw : tsRaw * 1000) : tsRaw;
        const lp = tsMs ? toLocalParts(tsMs) : fallbackLp;
        if (lp && Number(lp.dateKey.slice(0, 4)) !== year) continue;

        recordTimestamp(lp, dailyMap, hourly, convId, earliestRef, latestRef);

        const evType = String(obj.type || wireMsg?.type || obj.event || obj.method || payload?.type || '');
        const role = obj.role || payload?.role || wireMsg?.role;

        if (evType === 'llm.request') {
          const reqM = normalizeKimiModel(obj.model || payload?.model);
          if (reqM) latestRequestModel = reqM;
        }

        let countedModelTurn = false;
        if (role === 'user' || evType === 'UserMessage' || (evType === 'context.append_message' && role === 'user')) {
          userTurns++;
          if (lp) dailyMap[lp.dateKey].userTurns++;
          const txt = typeof payload?.content === 'string'
            ? payload.content
            : typeof obj.content === 'string'
              ? obj.content
              : '';
          recordCatchphrases(txt, catchCounts);
        } else if (role === 'assistant' || evType === 'llm.request' || evType === 'TurnEnd') {
          modelTurns++;
          countedModelTurn = true;
          if (lp) dailyMap[lp.dateKey].modelTurns++;
        }

        // Token usage: aligns with tokscale kimi.rs!
        // - kimi-code: type === 'usage.record' with usageScope === 'turn' (skip session summaries to avoid double counting!)
        // - legacy kimi-cli: message.type === 'StatusUpdate' -> message.payload.token_usage
        const isSessionSummary = evType === 'usage.record' && obj.usageScope && obj.usageScope !== 'turn';
        const isLoopEndDuplicate = evType === 'context.append_loop_event';
        const usage = isSessionSummary || isLoopEndDuplicate
          ? null
          : (wireMsg?.payload?.token_usage || payload?.token_usage || obj.token_usage || obj.usage || payload?.usage);
        let stepTot = 0;
        if (usage && typeof usage === 'object') {
          const inp = Number(usage.inputOther ?? usage.input_other ?? usage.input_tokens ?? usage.prompt_tokens ?? 0);
          const out = Number(usage.output ?? usage.output_tokens ?? usage.completion_tokens ?? 0);
          const cac = Number(usage.inputCacheRead ?? usage.input_cache_read ?? usage.cache_read_input_tokens ?? usage.cached_tokens ?? 0)
            + Number(usage.inputCacheCreation ?? usage.input_cache_creation ?? usage.cache_creation_input_tokens ?? 0);
          stepTot = Number(usage.total_tokens || usage.totalTokens || (inp + out + cac));
          if (stepTot > 0) {
            if (!countedModelTurn) {
              modelTurns++;
              if (lp) dailyMap[lp.dateKey].modelTurns++;
            }
            inputTokens += Math.max(0, inp);
            outputTokens += Math.max(0, out);
            cacheTokens += Math.max(0, cac);
            totalTokens += stepTot;
            if (lp) dailyMap[lp.dateKey].tokens += stepTot;
          }
        }

        const model = normalizeKimiModel(obj.model || payload?.model) || latestRequestModel || defaultModel || 'kimi-for-coding';
        if (model && (stepTot > 0 || role === 'assistant' || evType === 'llm.request')) {
          if (!modelsMap[model]) modelsMap[model] = { turns: 0, tokens: 0, days: new Set() };
          modelsMap[model].turns++;
          modelsMap[model].tokens += stepTot;
          if (lp) modelsMap[model].days.add(lp.dateKey);
        }

        // Tool calls (Wire ToolCall or Anthropic/OpenAI tool_use/tool_calls)
        if (evType === 'ToolCall' || payload?.type === 'ToolCall') {
          totalToolCalls++;
          const fn = payload?.function?.name || payload?.name || 'ToolCall';
          toolsMap[fn] = (toolsMap[fn] || 0) + 1;
          if (/^mcp/i.test(fn) || fn.includes('mcp')) {
            mcpToolCalls++;
            const srv = fn.split(/[_:-]/)[1] || 'MCP';
            mcpServersMap[srv] = (mcpServersMap[srv] || 0) + 1;
          }
          if (payload?.function?.arguments || payload?.arguments) {
            extractExts(String(payload?.function?.arguments || payload?.arguments));
          }
        }
        const toolCallsArr = payload?.tool_calls || obj.tool_calls;
        if (Array.isArray(toolCallsArr)) {
          for (const tc of toolCallsArr) {
            totalToolCalls++;
            const fn = tc?.function?.name || tc?.name || 'tool';
            toolsMap[fn] = (toolsMap[fn] || 0) + 1;
            if (/^mcp/i.test(fn) || fn.includes('mcp')) mcpToolCalls++;
            if (tc?.function?.arguments) extractExts(String(tc.function.arguments));
          }
        }
        if (Array.isArray(payload?.content)) {
          for (const blk of payload.content) {
            if (blk?.type === 'tool_use' && blk.name) {
              totalToolCalls++;
              toolsMap[blk.name] = (toolsMap[blk.name] || 0) + 1;
              if (blk.input) extractExts(JSON.stringify(blk.input));
            }
          }
        }
      }
    }

    // 2. Supplement from top-level session_index.jsonl
    const idxPath = path.join(root, 'session_index.jsonl');
    if (fs.existsSync(idxPath)) {
      for (const line of fs.readFileSync(idxPath, 'utf8').split(/\r?\n/).filter(Boolean)) {
        try {
          const o = JSON.parse(line);
          const ts = o.updated_at || o.created_at || o.timestamp;
          const lp = ts ? toLocalParts(ts) : null;
          if (lp && Number(lp.dateKey.slice(0, 4)) === year) {
            recordTimestamp(lp, dailyMap, hourly, o.session_id || o.id, earliestRef, latestRef);
            if (o.work_dir || o.cwd) workspaces.add(o.work_dir || o.cwd);
          }
        } catch {}
      }
    }

    // 3. Supplement from database/session-index-v5.sqlite (read-only metadata columns only)
    const sqPath = path.join(root, 'database', 'session-index-v5.sqlite');
    if (DatabaseSync && fs.existsSync(sqPath)) {
      try {
        const db = new DatabaseSync(sqPath, { readOnly: true });
        const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
        for (const t of tables) {
          const cols = db.prepare(`PRAGMA table_info("${t.name}")`).all().map((c) => c.name);
          const tsCol = cols.find((c) => /^(updated_at|created_at|timestamp|last_active_at)$/i.test(c));
          const idCol = cols.find((c) => /^(id|session_id)$/i.test(c));
          if (!tsCol) continue;
          const sel = [idCol, tsCol].filter(Boolean).map((c) => `"${c}"`).join(', ');
          const rows = db.prepare(`SELECT ${sel} FROM "${t.name}" LIMIT 1000`).all();
          for (const r of rows) {
            const rawTs = r[tsCol];
            const ms = typeof rawTs === 'number' ? (rawTs > 1e12 ? rawTs : rawTs * 1000) : rawTs;
            const lp = ms ? toLocalParts(ms) : null;
            if (lp && Number(lp.dateKey.slice(0, 4)) === year) {
              recordTimestamp(lp, dailyMap, hourly, idCol ? String(r[idCol]) : t.name, earliestRef, latestRef);
            }
          }
        }
        db.close();
      } catch {}
    }
  }

  const catchphrases = finalizeCatchphrases(catchCounts, userTurns);

  const mcpServers = Object.entries(mcpServersMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  return buildGenericReport({
    agentId: 'kimi',
    agentName: 'Kimi Code',
    landName: 'KIMI LAND',
    plan: 'Kimi Code',
    year,
    dailyMap,
    hourly,
    totalTokens,
    inputTokens,
    outputTokens,
    cacheTokens,
    userTurns,
    modelTurns,
    totalToolCalls,
    mcpToolCalls,
    subagentInvocations,
    modelsMap,
    langsMap,
    toolsMap,
    mcpServers,
    catchphrases,
    projectsCount: workspaces.size,
    earliest: earliestRef.val || earliestRef.fallback,
    latestNight: latestRef.val,
  });
}

// =========================================================================
// DEDICATED MINIMAX SCANNER (~/.minimax / mcode / MiniMax Desktop: messages.jsonl + runtime-state.sqlite)
// =========================================================================
function scanMiniMax(year = 2026, customDir = null) {
  const localAppData = process.env.LOCALAPPDATA || path.join(HOME, 'AppData', 'Local');
  const roots = customDir
    ? [customDir]
    : [
        process.env.MINIMAX_DATA_DIR,
        process.env.MAVIS_DATA_DIR,
        path.join(HOME, '.minimax'),
        path.join(HOME, '.mmx'),
        path.join(localAppData, 'com.minimax.hub.global'),
        path.join(APPDATA, 'com.minimax.hub.global'),
      ].filter((p) => p && fs.existsSync(p));

  const dailyMap = {};
  const hourly = new Array(24).fill(0);
  const modelsMap = {};
  const langsMap = {};
  const toolsMap = {};
  const mcpServersMap = {};
  const catchCounts = Object.fromEntries(CATCHPHRASE_PATTERNS.map((p) => [p.label, 0]));
  const earliestRef = { val: null };
  const latestRef = { val: null };

  let totalTokens = 0, inputTokens = 0, outputTokens = 0, cacheTokens = 0;
  let userTurns = 0, modelTurns = 0, totalToolCalls = 0, mcpToolCalls = 0, subagentInvocations = 0;
  let defaultModel = null;
  const sessionDirs = new Set();

  const extractExts = (str) => {
    const matches = String(str || '').match(/\.(tsx?|jsx?|mjs|py|java|kt|go|rs|html|css|scss|vue|cs|cpp|sql|sh|ps1)\b/gi);
    if (!matches) return;
    for (const m of matches) {
      const lang = EXT_TO_LANG[m.toLowerCase()];
      if (lang) langsMap[lang] = (langsMap[lang] || 0) + 1;
    }
  };

  for (const root of roots) {
    // Optional default model hint from config.yaml / config.json (model name ONLY, never secrets!)
    for (const cfgFile of ['config.yaml', 'config.yml', 'config.json']) {
      const cp = path.join(root, cfgFile);
      if (!fs.existsSync(cp)) continue;
      try {
        const raw = fs.readFileSync(cp, 'utf8');
        const mMatch = raw.match(/(?:^|\n)\s*"?model"?\s*[:=]\s*["']?([A-Za-z0-9._/-]+)["']?/);
        if (mMatch?.[1]) { defaultModel = mMatch[1].trim(); break; }
      } catch {}
    }

    // 1. Walk v2/sessions, sessions, projects, history JSONL logs (e.g. messages.jsonl)
    const subRoots = [
      path.join(root, 'v2', 'sessions'),
      path.join(root, 'sessions'),
      path.join(root, 'projects'),
      path.join(root, 'history'),
    ].filter((d) => fs.existsSync(d));
    const jsonlFiles = subRoots.length
      ? subRoots.flatMap((d) => walkJsonl(d, 300)).slice(0, 500)
      : walkJsonl(root, 300);

    for (const file of jsonlFiles) {
      sessionDirs.add(path.dirname(file));
      const convId = path.basename(path.dirname(file)) + ':' + path.basename(file, '.jsonl');
      let fallbackLp = null;
      try { fallbackLp = toLocalParts(fs.statSync(file).mtimeMs); } catch {}

      let lines;
      try { lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean); } catch { continue; }
      for (const line of lines) {
        let obj;
        try { obj = JSON.parse(line); } catch { continue; }
        const tsRaw = obj.timestampMs || obj.timestamp || obj.created_at || obj.createdAt || obj.ts || obj.message?.timestamp;
        const tsMs = typeof tsRaw === 'number' ? (tsRaw > 1e12 ? tsRaw : tsRaw * 1000) : tsRaw;
        const lp = tsMs ? toLocalParts(tsMs) : fallbackLp;
        if (lp && Number(lp.dateKey.slice(0, 4)) !== year) continue;

        recordTimestamp(lp, dailyMap, hourly, obj.session_id || obj.sessionId || convId, earliestRef, latestRef);

        const role = obj.role || obj.message?.role || obj.type;
        if (role === 'user' || role === 'USER_INPUT') {
          userTurns++;
          if (lp) dailyMap[lp.dateKey].userTurns++;
          const rawContent = obj.content ?? obj.message?.content;
          const txt = typeof rawContent === 'string'
            ? rawContent
            : Array.isArray(rawContent)
              ? rawContent.map((b) => (typeof b === 'string' ? b : b?.text || '')).join(' ')
              : '';
          recordCatchphrases(txt, catchCounts);
        } else if (role === 'assistant' || role === 'model' || role === 'PLANNER_RESPONSE' || obj.type === 'exec.completed') {
          modelTurns++;
          if (lp) dailyMap[lp.dateKey].modelTurns++;
        }

        // Aligns with tokscale mcode.rs + mcode/runtime.rs:
        // 1) Runtime v2 messages.jsonl: message.usage { input, output, cacheRead, cacheWrite }
        // 2) Headless exec.completed/message: usage { inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens }
        // 3) Standard snake_case: { input_tokens, output_tokens, cache_read_input_tokens, cache_creation_input_tokens }
        const usage = obj.result?.usage || obj.message?.usage || obj.usage || obj.token_usage;
        let stepTot = 0;
        if (usage && typeof usage === 'object') {
          const inp = Number(usage.input ?? usage.inputTokens ?? usage.input_tokens ?? usage.prompt_tokens ?? 0);
          const out = Number(usage.output ?? usage.outputTokens ?? usage.output_tokens ?? usage.completion_tokens ?? 0);
          const cac = Number(usage.cacheRead ?? usage.cacheReadTokens ?? usage.cache_read_input_tokens ?? usage.cache_read_tokens ?? usage.cached_tokens ?? 0)
            + Number(usage.cacheWrite ?? usage.cacheWriteTokens ?? usage.cache_creation_input_tokens ?? 0);
          const rawTot = Number(usage.totalTokens ?? usage.total_tokens ?? 0);
          stepTot = rawTot > 0 ? Math.max(rawTot, inp + out + cac) : (inp + out + cac);
          if (stepTot > 0) {
            const nonCacheInp = inp >= cac && rawTot > 0 && rawTot <= inp + out + 10 ? inp - cac : inp;
            inputTokens += Math.max(0, nonCacheInp);
            outputTokens += Math.max(0, out);
            cacheTokens += Math.max(0, cac);
            totalTokens += stepTot;
            if (lp) dailyMap[lp.dateKey].tokens += stepTot;
          }
        }

        const rawModel = obj.result?.model?.modelId || obj.model?.modelId || obj.message?.model || (typeof obj.model === 'string' ? obj.model : null) || defaultModel;
        if (rawModel && typeof rawModel === 'string' && (stepTot > 0 || role === 'assistant' || role === 'model' || obj.type === 'exec.completed')) {
          if (!modelsMap[rawModel]) modelsMap[rawModel] = { turns: 0, tokens: 0, days: new Set() };
          modelsMap[rawModel].turns++;
          modelsMap[rawModel].tokens += stepTot;
          if (lp) modelsMap[rawModel].days.add(lp.dateKey);
        }

        const content = obj.message?.content ?? obj.content;
        if (Array.isArray(content)) {
          for (const blk of content) {
            if (blk?.type === 'tool_use' && blk.name) {
              totalToolCalls++;
              toolsMap[blk.name] = (toolsMap[blk.name] || 0) + 1;
              if (/^mcp/i.test(blk.name) || blk.name.includes('mcp')) {
                mcpToolCalls++;
                const srv = blk.name.split(/[_:-]/)[1] || 'MCP';
                mcpServersMap[srv] = (mcpServersMap[srv] || 0) + 1;
              }
              if (blk.name === 'Task' || /subagent|spawn/i.test(blk.name)) subagentInvocations++;
              if (blk.input) extractExts(JSON.stringify(blk.input));
            }
          }
        }
        const toolCalls = obj.tool_calls || obj.message?.tool_calls;
        if (Array.isArray(toolCalls)) {
          for (const tc of toolCalls) {
            totalToolCalls++;
            const fn = tc?.function?.name || tc?.name || 'tool';
            toolsMap[fn] = (toolsMap[fn] || 0) + 1;
            if (/^mcp/i.test(fn) || fn.includes('mcp')) mcpToolCalls++;
            if (tc?.function?.arguments) extractExts(String(tc.function.arguments));
          }
        }
      }
    }

    // 2. Supplement from v2/sqlite/runtime-state.sqlite (read-only metadata columns ONLY — never reads raw message bodies!)
    const sqPath = path.join(root, 'v2', 'sqlite', 'runtime-state.sqlite');
    if (DatabaseSync && fs.existsSync(sqPath)) {
      try {
        const db = new DatabaseSync(sqPath, { readOnly: true });
        const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
        for (const t of tables) {
          const cols = db.prepare(`PRAGMA table_info("${t.name}")`).all().map((c) => c.name);
          const tsCol = cols.find((c) => /^(created_at|updated_at|started_at|timestamp)$/i.test(c));
          const idCol = cols.find((c) => /^(id|session_id|thread_id)$/i.test(c));
          const modelCol = cols.find((c) => /^(model|model_id|model_name)$/i.test(c));
          const tokCol = cols.find((c) => /^(tokens_used|total_tokens)$/i.test(c));
          if (!tsCol) continue;
          const sel = [idCol, tsCol, modelCol, tokCol].filter(Boolean).map((c) => `"${c}"`).join(', ');
          const rows = db.prepare(`SELECT ${sel} FROM "${t.name}" LIMIT 1000`).all();
          for (const r of rows) {
            const rawTs = r[tsCol];
            const ms = typeof rawTs === 'number' ? (rawTs > 1e12 ? rawTs : rawTs * 1000) : rawTs;
            const lp = ms ? toLocalParts(ms) : null;
            if (lp && Number(lp.dateKey.slice(0, 4)) === year) {
              recordTimestamp(lp, dailyMap, hourly, idCol ? String(r[idCol]) : t.name, earliestRef, latestRef);
              if (modelCol && r[modelCol]) {
                const mn = String(r[modelCol]);
                if (!modelsMap[mn]) modelsMap[mn] = { turns: 0, tokens: 0, days: new Set() };
                modelsMap[mn].turns++;
                modelsMap[mn].days.add(lp.dateKey);
              }
              if (tokCol && totalTokens === 0 && Number(r[tokCol]) > 0) {
                const tk = Number(r[tokCol]);
                totalTokens += tk;
                dailyMap[lp.dateKey].tokens += tk;
              }
            }
          }
        }
        db.close();
      } catch {}
    }
  }

  const catchphrases = finalizeCatchphrases(catchCounts, userTurns);

  const mcpServers = Object.entries(mcpServersMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  return buildGenericReport({
    agentId: 'minimax',
    agentName: 'MiniMax',
    landName: 'MINIMAX LAND',
    plan: 'MiniMax',
    year,
    dailyMap,
    hourly,
    totalTokens,
    inputTokens,
    outputTokens,
    cacheTokens,
    userTurns,
    modelTurns,
    totalToolCalls,
    mcpToolCalls,
    subagentInvocations,
    modelsMap,
    langsMap,
    toolsMap,
    mcpServers,
    catchphrases,
    projectsCount: Math.min(30, sessionDirs.size),
    earliest: earliestRef.val || earliestRef.fallback,
    latestNight: latestRef.val,
  });
}

export function detectInstalledAgents() {
  const localAppData = process.env.LOCALAPPDATA || path.join(HOME, 'AppData', 'Local');
  const traeAppData = getTraeCandidateRoots()[0];
  const claudeDir = [
    process.env.CLAUDE_CONFIG_DIR ? path.join(process.env.CLAUDE_CONFIG_DIR, 'projects') : null,
    path.join(HOME, '.claude', 'projects'),
    path.join(HOME, '.config', 'claude', 'projects'),
  ].find((p) => p && fs.existsSync(p));
  const codexRoot = process.env.CODEX_HOME || path.join(HOME, '.codex');
  const codexDir = [
    path.join(codexRoot, 'state_5.sqlite'),
    path.join(codexRoot, 'sessions'),
    path.join(codexRoot, 'archived_sessions'),
  ].find((p) => fs.existsSync(p));
  const geminiDir = [
    process.env.GEMINI_CLI_HOME ? path.join(process.env.GEMINI_CLI_HOME, 'tmp') : null,
    path.join(HOME, '.gemini', 'tmp'),
  ].find((p) => p && fs.existsSync(p));
  const workbuddyDir = [process.env.WORKBUDDY_HOME, path.join(HOME, '.workbuddy'), path.join(HOME, '.codebuddy')].find((p) => p && fs.existsSync(p));
  const kimiDir = [process.env.KIMI_CODE_HOME, process.env.KIMI_HOME, path.join(HOME, '.kimi-code'), path.join(HOME, '.kimi')].find((p) => p && fs.existsSync(p));
  const minimaxDir = [
    process.env.MINIMAX_DATA_DIR,
    process.env.MAVIS_DATA_DIR,
    path.join(HOME, '.minimax'),
    path.join(HOME, '.mmx'),
    path.join(localAppData, 'com.minimax.hub.global'),
    path.join(APPDATA, 'com.minimax.hub.global'),
  ].find((p) => p && fs.existsSync(p));

  const candidates = [
    { id: 'antigravity', name: 'Antigravity', dir: path.join(HOME, '.gemini', 'antigravity', 'brain') },
    { id: 'claude', name: 'Claude Code', dir: claudeDir || path.join(HOME, '.claude', 'projects') },
    { id: 'codex', name: 'Codex', dir: codexDir || path.join(codexRoot, 'sessions') },
    { id: 'cursor', name: 'Cursor', dir: path.join(APPDATA, 'Cursor', 'User', 'workspaceStorage') },
    { id: 'gemini', name: 'Gemini CLI', dir: geminiDir || path.join(HOME, '.gemini', 'tmp') },
    { id: 'trae', name: 'TRAE', dir: traeAppData || path.join(HOME, '.trae') },
    { id: 'workbuddy', name: 'WorkBuddy', dir: workbuddyDir || path.join(HOME, '.workbuddy') },
    { id: 'kimi', name: 'Kimi Code', dir: kimiDir || path.join(HOME, '.kimi-code') },
    { id: 'minimax', name: 'MiniMax', dir: minimaxDir || path.join(HOME, '.minimax') },
  ];
  return candidates.map((c) => ({
    ...c,
    detected: fs.existsSync(c.dir),
  }));
}

function detectBestAgent(year) {
  const detected = detectInstalledAgents().filter((a) => a.detected);
  if (!detected.length) return null;
  let best = null;
  let bestScore = -1;
  for (const cand of detected) {
    try {
      const r = scanAgentUsage(cand.id, { year });
      const score =
        (r.journey?.activeDays || 0) * 100 +
        (r.journey?.mainConversations || 0) * 20 +
        Math.min(500, Math.floor((r.compute?.totalTokens || 0) / 1_000_000));
      if (score > bestScore) {
        bestScore = score;
        best = r;
      }
    } catch {}
  }
  return best;
}

export function applyProfileMode(report, mode = 'auto') {
  if (!report) return report;
  const m = String(mode || 'auto').toLowerCase().trim();
  if (m === 'office') {
    report.profile = 'office';
    if (report.models?.domains?.length) report.models.languages = report.models.domains;
    if (report.clock?.copy) report.clock.copy = report.clock.copy.replace(/代码库/g, '桌面').replace(/需求/g, '任务');
  } else if (m === 'dev' || m === 'developer') {
    report.profile = 'developer';
  } else if (!report.profile) {
    report.profile = 'developer';
  }
  const matched = matchPersonaFromStats(report);
  report.persona = {
    id: matched.id,
    tier: matched.tier,
    title: matched.title,
    en: matched.en,
    desc: matched.desc,
  };
  return report;
}

export function scanAgentUsage(agentType = 'auto', options = {}) {
  const year = Number(options.year || new Date().getFullYear());
  const mode = options.mode || 'auto';
  const finish = (r) => applyProfileMode(r, mode);
  const normalized = String(agentType || 'auto').toLowerCase().trim();
  if (normalized === 'auto') {
    const best = detectBestAgent(year);
    if (best && (best.journey?.mainConversations > 0 || best.compute?.totalTokens > 0)) {
      return finish(best);
    }
    // Fallback to local git repo if available
    try {
      const cwd = options.repoPath || process.cwd();
      if (fs.existsSync(path.join(cwd, '.git'))) {
        return finish(scanAgentUsage('git', { ...options, year, repoPath: cwd }));
      }
    } catch {}
    // Final graceful fallback: anonymized demo data
    const demoPath = path.resolve(__dirname, '..', 'data', 'demo-2026-report.json');
    if (fs.existsSync(demoPath)) {
      return finish(JSON.parse(fs.readFileSync(demoPath, 'utf8')));
    }
  }
  if (normalized === 'antigravity') {
    return finish(scanAntigravity());
  }
  if (normalized === 'trae') {
    return finish(scanTrae(year, options.customDir, { forcePureJs: Boolean(options.forcePureJs) }));
  }
  if (normalized === 'codex') {
    return finish(scanCodex(year, options.customDir));
  }
  if (normalized === 'cursor') {
    return finish(scanCursor(year, options.customDir));
  }
  if (normalized === 'gemini' || normalized === 'gemini-cli') {
    return finish(scanGeminiCli(year, options.customDir));
  }
  if (normalized === 'workbuddy' || normalized === 'codebuddy') {
    return finish(scanWorkBuddy(year, options.customDir));
  }
  if (normalized === 'kimi' || normalized === 'kimi-code' || normalized === 'kimi-cli') {
    return finish(scanKimi(year, options.customDir));
  }
  if (normalized === 'minimax' || normalized === 'mcode' || normalized === 'minimax-code') {
    return finish(scanMiniMax(year, options.customDir));
  }
  if (normalized === 'claude' || normalized === 'claude-code') {
    return finish(scanClaude(year, options.customDir));
  }
  if (agentType === 'git' && options.repoPath) {
    const raw = execFileSync(
      'git',
      ['-C', options.repoPath, 'log', `--since=${year}-01-01`, '--format=%aI', '--name-only'],
      { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
    );
    const dailyMap = {};
    const hourly = new Array(24).fill(0);
    const langsMap = {};
    const earliestRef = { val: null };
    const latestRef = { val: null };
    let commits = 0;
    for (const line of raw.split(/\r?\n/)) {
      if (/^\d{4}-\d{2}-\d{2}T/.test(line)) {
        commits++;
        const lp = toLocalParts(line);
        recordTimestamp(lp, dailyMap, hourly, 'git', earliestRef, latestRef);
        if (lp) {
          dailyMap[lp.dateKey].userTurns++;
          dailyMap[lp.dateKey].modelTurns += 4;
        }
      } else if (line.trim()) {
        const ext = path.extname(line.trim()).toLowerCase();
        if (EXT_TO_LANG[ext]) langsMap[EXT_TO_LANG[ext]] = (langsMap[EXT_TO_LANG[ext]] || 0) + 1;
      }
    }
    return buildGenericReport({
      agentId: options.agentId || 'antigravity',
      agentName: options.agentName || 'AI Coding Agent',
      landName: 'AGENT LAND',
      year,
      dailyMap,
      hourly,
      totalTokens: commits * 180000,
      inputTokens: commits * 40000,
      outputTokens: commits * 15000,
      cacheTokens: commits * 125000,
      userTurns: commits,
      modelTurns: commits * 5,
      totalToolCalls: commits * 8,
      mcpToolCalls: 0,
      subagentInvocations: 0,
      modelsMap: {},
      langsMap,
      toolsMap: { Git提交: commits },
      projectsCount: 1,
      earliest: earliestRef.val,
      latestNight: latestRef.val,
    });
  }

  return scanJsonlAgent({
    agentId: agentType,
    agentName: agentType.toUpperCase(),
    landName: `${agentType.toUpperCase()} LAND`,
    baseDir: options.customDir || path.join(HOME, `.${agentType}`),
    year,
  });
}

export { PERSONAS };
