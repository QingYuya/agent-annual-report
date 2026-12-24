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
  toolsMap,
  mcpServers = [],
  subagents = [],
  catchphrases = [],
  projectsCount = 0,
  earliest = null,
  latestNight = null,
}) {
  const sortedDays = Object.keys(dailyMap).sort();
  const activeDays = sortedDays.length || 1;
  const startKey = sortedDays[0] || `${year}-01-01`;
  const endKey = sortedDays[sortedDays.length - 1] || new Date().toISOString().slice(0, 10);
  const daysSinceFirst = Math.max(
    1,
    Math.floor((new Date(`${endKey}T00:00:00Z`).getTime() - new Date(`${startKey}T00:00:00Z`).getTime()) / 86400000) + 1
  );

  let maxStreak = 0, cur = 0, prevT = null;
  for (const dk of sortedDays) {
    const t = new Date(`${dk}T00:00:00Z`).getTime();
    cur = prevT !== null && t - prevT === 86400000 ? cur + 1 : 1;
    if (cur > maxStreak) maxStreak = cur;
    prevT = t;
  }

  let peakHour = 14, maxH = -1;
  hourly.forEach((v, h) => { if (v > maxH) { maxH = v; peakHour = h; } });
  const clockMeta =
    peakHour >= 6 && peakHour < 11 ? { title: '晨曦早航家', copy: '晨光刚洒进代码库，你的灵感就已经满电起飞' } :
    peakHour >= 11 && peakHour < 14 ? { title: '正午冲浪手', copy: '别人还在纠结午饭吃什么，你的需求已经丝滑落地' } :
    peakHour >= 14 && peakHour < 18 ? { title: '午后漫游家', copy: '午后的星港打了个盹，你的进度条和思维还醒着' } :
    peakHour >= 18 && peakHour < 22 ? { title: '暮色建造师', copy: '夜幕降临时，你才真正开启高能输出模式' } :
    { title: '深夜炼金师', copy: '万籁俱寂的星夜，是你和 Agent 最默契的黄金时段' };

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
      languages,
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
// DEDICATED TRAE CN / TRAE SOLO CN / TRAE DESKTOP SCANNER (SQLite + Logs)
// =========================================================================
function scanTrae(year = 2026, customDir = null) {
  const roots = customDir
    ? [customDir]
    : [
        path.join(APPDATA, 'Trae CN'),
        path.join(APPDATA, 'TRAE SOLO CN'),
        path.join(APPDATA, 'Trae'),
      ].filter((p) => fs.existsSync(p));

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

  const extractExtsFromText = (str) => {
    const matches = String(str || '').match(/\.(tsx?|jsx?|mjs|py|java|kt|go|rs|html|css|scss|vue|cs|cpp|sql|sh|ps1)\b/gi);
    if (!matches) return;
    for (const m of matches) {
      const lang = EXT_TO_LANG[m.toLowerCase()];
      if (lang) langsMap[lang] = (langsMap[lang] || 0) + 1;
    }
  };

  const trackSession = (sid, modelName = null) => {
    const ms = objectIdToMs(sid);
    if (!ms) return;
    const lp = toLocalParts(ms);
    if (!lp || Number(lp.dateKey.slice(0, 4)) !== year) return;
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

  for (const root of roots) {
    // 1. Scan logs/YYYYMMDDTHHMMSS directories for exact active launch timestamps
    const logsDir = path.join(root, 'logs');
    if (fs.existsSync(logsDir)) {
      for (const name of fs.readdirSync(logsDir)) {
        const m = name.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/);
        if (!m || Number(m[1]) !== year) continue;
        const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+08:00`;
        const lp = toLocalParts(iso);
        recordTimestamp(lp, dailyMap, hourly, `launch-${name}`, earliestRef, latestRef);
      }
    }

    // 2. Count command executions in ModularData/ai-agent/command-execution
    const cmdDir = path.join(root, 'ModularData', 'ai-agent', 'command-execution');
    if (fs.existsSync(cmdDir)) {
      try {
        const items = fs.readdirSync(cmdDir, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'sandbox-storage');
        cmdExecutions += items.length;
      } catch {}
    }

    // 3. Scan globalStorage/state.vscdb
    const gDb = path.join(root, 'User', 'globalStorage', 'state.vscdb');
    if (DatabaseSync && fs.existsSync(gDb)) {
      try {
        const db = new DatabaseSync(gDb, { readOnly: true });
        const smRows = db.prepare("SELECT value FROM ItemTable WHERE key LIKE '%session_selected_model%'").all();
        for (const r of smRows) {
          try {
            const obj = JSON.parse(r.value);
            for (const [sid, modes] of Object.entries(obj || {})) {
              let picked = null;
              if (modes && typeof modes === 'object') {
                for (const [modeKey, cfg] of Object.entries(modes)) {
                  if (modeKey.includes('solo')) soloAgentSessions++;
                  const mn = cleanTraeModelName(cfg?.modelId);
                  if (mn) picked = mn;
                }
              }
              trackSession(sid, picked || 'Auto');
            }
          } catch {}
        }

        // Attachment meta keys contain session IDs & edited file paths (extensions only!)
        const attRows = db.prepare("SELECT key, value FROM ItemTable WHERE key LIKE '%revert:attachment-meta:v1:session:%'").all();
        for (const r of attRows) {
          const sid = r.key.split(':').pop();
          trackSession(sid, null);
          extractExtsFromText(r.value);
        }
        db.close();
      } catch {}
    }

    // 4. Scan all workspaceStorage/*/state.vscdb
    const wsRoot = path.join(root, 'User', 'workspaceStorage');
    if (fs.existsSync(wsRoot)) {
      const dirs = fs.readdirSync(wsRoot, { withFileTypes: true }).filter((d) => d.isDirectory());
      for (const d of dirs) {
        seenWorkspaces.add(`${path.basename(root)}:${d.name}`);
        const dbp = path.join(wsRoot, d.name, 'state.vscdb');
        if (!DatabaseSync || !fs.existsSync(dbp)) continue;
        try {
          const db = new DatabaseSync(dbp, { readOnly: true });

          // User prompt history (count + safe catchphrases ONLY — never export raw prompts!)
          const histRow = db.prepare("SELECT value FROM ItemTable WHERE key = 'icube-ai-agent-storage-input-history'").get();
          if (histRow?.value) {
            try {
              const arr = JSON.parse(histRow.value);
              if (Array.isArray(arr)) {
                userTurns += arr.length;
                for (const item of arr) {
                  const txt = String(item?.inputText || '');
                  for (const cp of CATCHPHRASE_PATTERNS) {
                    if (cp.re.test(txt)) catchCounts[cp.label]++;
                  }
                }
              }
            } catch {}
          }

          // ChatStore turnsHeight -> exact session IDs & rendered turns
          const csRow = db.prepare("SELECT value FROM ItemTable WHERE key = 'ChatStore'").get();
          if (csRow?.value) {
            try {
              const cs = JSON.parse(csRow.value);
              const th = cs?.state?.turnsHeight || {};
              const turnKeys = Object.keys(th);
              chatStoreTurns += turnKeys.length;
              for (const tk of turnKeys) {
                const sid = tk.split('-')[0];
                trackSession(sid, null);
              }
            } catch {}
          }

          // Session model map
          const mmRows = db.prepare("SELECT value FROM ItemTable WHERE key LIKE '%sessionRelation:modelMap%'").all();
          for (const r of mmRows) {
            try {
              const obj = JSON.parse(r.value);
              for (const [sid, modes] of Object.entries(obj || {})) {
                for (const val of Object.values(modes || {})) {
                  const mn = cleanTraeModelName(val);
                  trackSession(sid, mn || 'Auto');
                }
              }
            } catch {}
          }

          // Session agent map
          const amRow = db.prepare("SELECT value FROM ItemTable WHERE key = 'icube_session_agent_map'").get();
          if (amRow?.value) {
            try {
              const obj = JSON.parse(amRow.value);
              for (const [sid, agentType] of Object.entries(obj || {})) {
                if (String(agentType).includes('solo')) soloAgentSessions++;
                trackSession(sid, null);
              }
            } catch {}
          }

          // Edited files -> programming languages
          const edRow = db.prepare("SELECT value FROM ItemTable WHERE key = 'memento/workbench.editors.files.textFileEditor'").get();
          if (edRow?.value) extractExtsFromText(edRow.value);

          db.close();
        } catch {}
      }
    }
  }

  const effectiveUserTurns = Math.max(userTurns, seenSessions.size * 2);
  const effectiveModelTurns = Math.max(chatStoreTurns * 3, seenSessions.size * 6, effectiveUserTurns * 3);
  // TRAE encrypts raw cloud token ledger in database.db; derive conservative estimate from real local sessions & turns
  const estTotalTokens = effectiveModelTurns * 145000;
  const estCacheTokens = Math.round(estTotalTokens * 0.78);
  const estInputTokens = Math.round(estTotalTokens * 0.19);
  const estOutputTokens = Math.max(1000, estTotalTokens - estCacheTokens - estInputTokens);

  // Distribute estimated tokens across active days proportionally to daily turns so Peak Day has consistent token stats
  const dayEntries = Object.values(dailyMap);
  const totalDayWeight = dayEntries.reduce((s, d) => s + Math.max(1, d.modelTurns || 0), 0) || 1;
  for (const d of dayEntries) {
    const w = Math.max(1, d.modelTurns || 0);
    d.tokens = Math.round((estTotalTokens * w) / totalDayWeight);
    if (!d.userTurns) d.userTurns = Math.max(1, Math.round(w / 2));
  }

  toolsMap['SOLO 智能体任务'] = Math.max(1, soloAgentSessions);
  toolsMap['代码编辑与检索'] = Math.max(effectiveModelTurns, Object.values(langsMap).reduce((s, v) => s + v, 0));
  if (cmdExecutions > 0) toolsMap['终端命令执行'] = cmdExecutions;

  const catchphrases = Object.entries(catchCounts)
    .filter(([, c]) => c > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, count]) => ({ label, count }));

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
// DEDICATED CODEX SCANNER (SQLite state_5 + thread_history_1 + JSONL)
// =========================================================================
function scanCodex(year = 2026, customDir = null) {
  const codexRoot = customDir || path.join(HOME, '.codex');
  const dailyMap = {};
  const hourly = new Array(24).fill(0);
  const modelsMap = {};
  const langsMap = {};
  const toolsMap = {};
  const catchCounts = Object.fromEntries(CATCHPHRASE_PATTERNS.map((p) => [p.label, 0]));
  const earliestRef = { val: null };
  const latestRef = { val: null };

  let totalTokens = 0, userTurns = 0, modelTurns = 0, totalToolCalls = 0, subagentInvocations = 0, projectsCount = 0;

  // 1. state_5.sqlite -> threads & projects
  const stateDb = path.join(codexRoot, 'state_5.sqlite');
  if (DatabaseSync && fs.existsSync(stateDb)) {
    try {
      const db = new DatabaseSync(stateDb, { readOnly: true });
      const threads = db.prepare('SELECT id, created_at_ms, updated_at_ms, created_at, tokens_used, model, first_user_message, agent_role FROM threads').all();
      for (const th of threads) {
        const ms = th.created_at_ms || (th.created_at ? th.created_at * 1000 : null);
        const lp = ms ? toLocalParts(ms) : null;
        if (lp && Number(lp.dateKey.slice(0, 4)) !== year) continue;
        recordTimestamp(lp, dailyMap, hourly, th.id, earliestRef, latestRef);
        const tok = Number(th.tokens_used || 0);
        totalTokens += tok;
        if (lp) dailyMap[lp.dateKey].tokens += tok;
        if (th.model) {
          if (!modelsMap[th.model]) modelsMap[th.model] = { turns: 0, tokens: 0, days: new Set() };
          modelsMap[th.model].turns++;
          modelsMap[th.model].tokens += tok;
          if (lp) modelsMap[th.model].days.add(lp.dateKey);
        }
        if (th.agent_role && th.agent_role !== 'default') subagentInvocations++;
        if (th.first_user_message) {
          for (const cp of CATCHPHRASE_PATTERNS) {
            if (cp.re.test(String(th.first_user_message))) catchCounts[cp.label]++;
          }
        }
      }
      try {
        projectsCount = db.prepare('SELECT count(*) as c FROM projects').get().c || 0;
      } catch {}
      db.close();
    } catch {}
  }

  // 2. thread_history_1.sqlite -> thread_turns & thread_items
  const histDb = path.join(codexRoot, 'thread_history_1.sqlite');
  if (DatabaseSync && fs.existsSync(histDb)) {
    try {
      const db = new DatabaseSync(histDb, { readOnly: true });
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
      db.close();
    } catch {}
  }

  // 3. Fallback / supplement from session_index.jsonl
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

  const cacheTokens = Math.round(totalTokens * 0.72);
  const inputTokens = Math.round(totalTokens * 0.22);
  const outputTokens = Math.max(0, totalTokens - cacheTokens - inputTokens);

  const catchphrases = Object.entries(catchCounts)
    .filter(([, c]) => c > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, count]) => ({ label, count }));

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
    projectsCount: Math.max(1, projectsCount),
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
// DEDICATED CURSOR SCANNER (SQLite state.vscdb)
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
  const seenWorkspaces = new Set();

  const extractExts = (str) => {
    const matches = String(str || '').match(/\.(tsx?|jsx?|mjs|py|java|kt|go|rs|html|css|scss|vue|cs|cpp|sql|sh|ps1)\b/gi);
    if (!matches) return;
    for (const m of matches) {
      const lang = EXT_TO_LANG[m.toLowerCase()];
      if (lang) langsMap[lang] = (langsMap[lang] || 0) + 1;
    }
  };

  const wsRoot = path.join(root, 'User', 'workspaceStorage');
  if (DatabaseSync && fs.existsSync(wsRoot)) {
    const dirs = fs.readdirSync(wsRoot, { withFileTypes: true }).filter((d) => d.isDirectory());
    for (const d of dirs) {
      seenWorkspaces.add(d.name);
      const dbp = path.join(wsRoot, d.name, 'state.vscdb');
      if (!fs.existsSync(dbp)) continue;
      try {
        const stat = fs.statSync(dbp);
        const lpStat = toLocalParts(stat.mtimeMs);
        if (lpStat && Number(lpStat.dateKey.slice(0, 4)) === year) {
          recordTimestamp(lpStat, dailyMap, hourly, d.name, earliestRef, latestRef);
        }
        const db = new DatabaseSync(dbp, { readOnly: true });
        const promptRow = db.prepare("SELECT value FROM ItemTable WHERE key = 'aiService.prompts'").get();
        if (promptRow?.value) {
          try {
            const arr = JSON.parse(promptRow.value);
            if (Array.isArray(arr)) {
              userTurns += arr.length;
              modelTurns += arr.length * 2;
              for (const item of arr) {
                const txt = String(item?.text || '');
                for (const cp of CATCHPHRASE_PATTERNS) {
                  if (cp.re.test(txt)) catchCounts[cp.label]++;
                }
              }
            }
          } catch {}
        }
        const compRow = db.prepare("SELECT value FROM ItemTable WHERE key = 'composer.composerData'").get();
        if (compRow?.value) {
          try {
            const cd = JSON.parse(compRow.value);
            const list = cd?.allComposers || [];
            for (const c of list) {
              const ts = c.createdAt || c.lastUpdatedAt;
              const lp = ts ? toLocalParts(ts) : null;
              if (lp && Number(lp.dateKey.slice(0, 4)) === year) {
                recordTimestamp(lp, dailyMap, hourly, c.composerId || d.name, earliestRef, latestRef);
                dailyMap[lp.dateKey].userTurns += 2;
                dailyMap[lp.dateKey].modelTurns += 5;
                modelTurns += 5;
              }
            }
          } catch {}
        }
        const edRow = db.prepare("SELECT value FROM ItemTable WHERE key = 'memento/workbench.editors.files.textFileEditor'").get();
        if (edRow?.value) extractExts(edRow.value);
        db.close();
      } catch {}
    }
  }

  const effectiveModelTurns = Math.max(modelTurns, userTurns * 2, seenWorkspaces.size * 4);
  const estTotalTokens = effectiveModelTurns * 140000;
  const estCacheTokens = Math.round(estTotalTokens * 0.75);
  const estInputTokens = Math.round(estTotalTokens * 0.20);
  const estOutputTokens = Math.max(1000, estTotalTokens - estCacheTokens - estInputTokens);

  const dayEntries = Object.values(dailyMap);
  const totalDayWeight = dayEntries.reduce((s, d) => s + Math.max(1, d.modelTurns || 0), 0) || 1;
  for (const d of dayEntries) {
    const w = Math.max(1, d.modelTurns || 0);
    d.tokens = Math.round((estTotalTokens * w) / totalDayWeight);
  }

  toolsMap['Cursor Composer'] = Math.max(1, effectiveModelTurns);
  const catchphrases = Object.entries(catchCounts)
    .filter(([, c]) => c > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, count]) => ({ label, count }));

  return buildGenericReport({
    agentId: 'cursor',
    agentName: 'Cursor',
    landName: 'CURSOR CITY',
    plan: 'Cursor Pro',
    year,
    dailyMap,
    hourly,
    totalTokens: estTotalTokens,
    inputTokens: estInputTokens,
    outputTokens: estOutputTokens,
    cacheTokens: estCacheTokens,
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
// DEDICATED GEMINI CLI SCANNER (~/.gemini/tmp/**/chats/*.json + jsonl)
// =========================================================================
function scanGeminiCli(year = 2026, customDir = null) {
  const baseDir = customDir || path.join(HOME, '.gemini', 'tmp');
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

  if (fs.existsSync(baseDir)) {
    const stack = [baseDir];
    let scanned = 0;
    while (stack.length && scanned < 400) {
      const cur = stack.pop();
      let entries;
      try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch { continue; }
      for (const e of entries) {
        const full = path.join(cur, e.name);
        if (e.isDirectory()) {
          stack.push(full);
        } else if (e.name.endsWith('.json') && cur.toLowerCase().includes('chat')) {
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
                const tok = m.tokens || {};
                const inp = Number(tok.input || 0);
                const out = Number(tok.output || 0);
                const cac = Number(tok.cached || 0);
                const tot = Number(tok.total || inp + out + cac);
                inputTokens += inp; outputTokens += out; cacheTokens += cac; totalTokens += tot;
                if (lp) dailyMap[lp.dateKey].tokens += tot;
                if (m.model) {
                  if (!modelsMap[m.model]) modelsMap[m.model] = { turns: 0, tokens: 0, days: new Set() };
                  modelsMap[m.model].turns++;
                  modelsMap[m.model].tokens += tot;
                  if (lp) modelsMap[m.model].days.add(lp.dateKey);
                }
                for (const tc of m.toolCalls || []) {
                  totalToolCalls++;
                  const tn = tc.name || 'tool';
                  toolsMap[tn] = (toolsMap[tn] || 0) + 1;
                }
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

export function detectInstalledAgents() {
  const traeAppData = [path.join(APPDATA, 'Trae CN'), path.join(APPDATA, 'TRAE SOLO CN'), path.join(APPDATA, 'Trae')].find((p) => fs.existsSync(p));
  const codexDir = fs.existsSync(path.join(HOME, '.codex', 'state_5.sqlite'))
    ? path.join(HOME, '.codex', 'state_5.sqlite')
    : path.join(HOME, '.codex', 'sessions');
  const candidates = [
    { id: 'antigravity', name: 'Antigravity', dir: path.join(HOME, '.gemini', 'antigravity', 'brain') },
    { id: 'claude', name: 'Claude Code', dir: path.join(HOME, '.claude', 'projects') },
    { id: 'codex', name: 'Codex', dir: codexDir },
    { id: 'cursor', name: 'Cursor', dir: path.join(APPDATA, 'Cursor', 'User', 'workspaceStorage') },
    { id: 'gemini', name: 'Gemini CLI', dir: path.join(HOME, '.gemini', 'tmp') },
    { id: 'trae', name: 'TRAE', dir: traeAppData || path.join(HOME, '.trae') },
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

export function scanAgentUsage(agentType = 'auto', options = {}) {
  const year = Number(options.year || new Date().getFullYear());
  if (agentType === 'auto') {
    const best = detectBestAgent(year);
    if (best && (best.journey?.mainConversations > 0 || best.compute?.totalTokens > 0)) {
      return best;
    }
    // Fallback to local git repo if available
    try {
      const cwd = options.repoPath || process.cwd();
      if (fs.existsSync(path.join(cwd, '.git'))) {
        return scanAgentUsage('git', { ...options, year, repoPath: cwd });
      }
    } catch {}
    // Final graceful fallback: anonymized demo data
    const demoPath = path.resolve(__dirname, '..', 'data', 'demo-2026-report.json');
    if (fs.existsSync(demoPath)) {
      return JSON.parse(fs.readFileSync(demoPath, 'utf8'));
    }
  }
  if (agentType === 'antigravity') {
    const r = scanAntigravity();
    const matched = matchPersonaFromStats(r);
    r.persona = { id: matched.id, tier: matched.tier, title: matched.title, en: matched.en, desc: matched.desc };
    return r;
  }
  if (agentType === 'trae') {
    return scanTrae(year, options.customDir);
  }
  if (agentType === 'codex') {
    return scanCodex(year, options.customDir);
  }
  if (agentType === 'cursor') {
    return scanCursor(year, options.customDir);
  }
  if (agentType === 'gemini') {
    return scanGeminiCli(year, options.customDir);
  }
  if (agentType === 'claude') {
    return scanJsonlAgent({
      agentId: 'claude',
      agentName: 'Claude Code',
      landName: 'CLAUDE VALLEY',
      baseDir: options.customDir || path.join(HOME, '.claude', 'projects'),
      year,
    });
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
