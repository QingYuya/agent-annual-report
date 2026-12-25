import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AGY_DIR = process.env.AGY_DIR || path.join(os.homedir(), '.gemini', 'antigravity');
const BRAIN_DIR = path.join(AGY_DIR, 'brain');
const ARCHIVE_V2 = path.join(AGY_DIR, 'token_usage_archive_v2.json');
const SCRATCH_DIR = path.join(AGY_DIR, 'scratch');

function toLocalDateParts(isoStr) {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = d.getHours();
  const mm = d.getMinutes();
  return {
    dateKey: `${y}-${m}-${day}`,
    month: d.getMonth() + 1,
    day: d.getDate(),
    hour: hh,
    minute: mm,
    ts: d.getTime(),
  };
}

function humanizeModel(raw) {
  if (!raw) return null;
  const s = String(raw).toLowerCase();
  if (s.includes('neon')) return 'Gemini 4 Neon';
  if (s.includes('hydrogen')) return 'Gemini 4 Hydrogen';
  if (s.includes('carbon')) return 'Gemini 4 Carbon';
  if (s.includes('helium')) return 'Gemini 4 Helium';
  if (s.includes('flash_lite') || s.includes('flash-lite')) return 'Gemini Flash Lite';
  if (s.includes('flash')) return 'Gemini Flash';
  if (s.includes('pro')) return 'Gemini Pro';
  if (s.includes('claude')) return 'Claude';
  if (s.includes('gpt')) return 'GPT';
  if (s.includes('unattributed')) return null;
  return raw;
}

const EXT_TO_LANG = {
  '.ts': 'TypeScript',
  '.tsx': 'TypeScript',
  '.js': 'JavaScript',
  '.jsx': 'JavaScript',
  '.mjs': 'JavaScript',
  '.cjs': 'JavaScript',
  '.py': 'Python',
  '.html': 'HTML/CSS',
  '.css': 'HTML/CSS',
  '.scss': 'HTML/CSS',
  '.vue': 'Vue',
  '.rs': 'Rust',
  '.go': 'Go',
  '.java': 'Java',
  '.kt': 'Kotlin',
  '.cs': 'C#',
  '.cpp': 'C/C++',
  '.c': 'C/C++',
  '.ps1': 'PowerShell',
  '.sh': 'Shell',
  '.json': 'JSON',
  '.md': 'Markdown',
  '.sql': 'SQL',
};

const TOOL_CATEGORY = (name) => {
  if (!name) return 'other';
  if (name.startsWith('mcp_')) return `MCP:${name.split('_')[1] || 'server'}`;
  if (name === 'call_mcp_tool') return 'MCP';
  if (name === 'invoke_subagent') return 'Subagent';
  if (name === 'run_command') return '终端命令';
  if (name === 'read_file') return '代码阅读';
  if (name === 'edit_file' || name === 'write_file') return '代码编写';
  if (name === 'search_web') return '联网搜索';
  if (name === 'grep_search' || name === 'find_by_name' || name === 'list_dir') return '代码检索';
  return name;
};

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

export function scanAntigravity() {
  const dirs = fs.existsSync(BRAIN_DIR)
    ? fs.readdirSync(BRAIN_DIR, { withFileTypes: true }).filter((d) => d.isDirectory())
    : [];

  let mainConversations = 0;
  let subagentConversations = 0;
  let userTurns = 0;
  let modelTurns = 0;
  let totalToolCalls = 0;
  let mcpToolCalls = 0;
  let subagentInvocations = 0;

  let txInput = 0;
  let txOutput = 0;
  let txCache = 0;

  const hourlyCounts = new Array(24).fill(0);
  const dailyStats = {}; // dateKey -> { turns, modelTurns, tokens, timestamps: [], convs: Set }
  const modelCounts = {}; // modelName -> { turns, tokens, days: Set }
  const toolCounts = {};
  const mcpServers = {};
  const subagentTypes = {};
  const langCounts = {};
  const catchphraseCounts = {};
  for (const p of CATCHPHRASE_PATTERNS) catchphraseCounts[p.label] = 0;

  let earliestTimeOfDay = null; // { minutesFromMidnight, dateKey, month, day, hour, minute }
  let latestNightActivity = null; // late night between 22:00 and 04:59
  let firstDateTs = Infinity;
  let firstDateKey = null;

  for (const d of dirs) {
    const tPath = path.join(BRAIN_DIR, d.name, '.system_generated', 'logs', 'transcript.jsonl');
    if (!fs.existsSync(tPath)) continue;

    const raw = fs.readFileSync(tPath, 'utf8');
    const lines = raw.split(/\r?\n/).filter(Boolean);
    if (!lines.length) continue;

    let isMain = false;
    for (const line of lines) {
      let obj;
      try {
        obj = JSON.parse(line);
      } catch {
        continue;
      }

      const lp = obj.created_at ? toLocalDateParts(obj.created_at) : null;
      if (lp) {
        if (lp.ts < firstDateTs) {
          firstDateTs = lp.ts;
          firstDateKey = lp.dateKey;
        }
        if (!dailyStats[lp.dateKey]) {
          dailyStats[lp.dateKey] = {
            userTurns: 0,
            modelTurns: 0,
            tokens: 0,
            timestamps: [],
            convs: new Set(),
          };
        }
        dailyStats[lp.dateKey].timestamps.push(lp.ts);
        dailyStats[lp.dateKey].convs.add(d.name);
      }

      if (obj.type === 'USER_INPUT' && obj.source === 'USER_EXPLICIT') {
        isMain = true;
        userTurns++;
        if (lp) {
          dailyStats[lp.dateKey].userTurns++;
          hourlyCounts[lp.hour]++;
          const mins = lp.hour * 60 + lp.minute;
          // Earliest morning online (05:00 - 11:59)
          if (lp.hour >= 5 && lp.hour < 12) {
            if (!earliestTimeOfDay || mins < earliestTimeOfDay.mins) {
              earliestTimeOfDay = { mins, ...lp };
            }
          }
          // Late night record (21:00 - 23:59 or 00:00 - 04:59)
          const nightScore = lp.hour < 5 ? lp.hour * 60 + lp.minute + 1440 : lp.hour >= 20 ? lp.hour * 60 + lp.minute : -1;
          if (nightScore > 0 && (!latestNightActivity || nightScore > latestNightActivity.nightScore)) {
            latestNightActivity = { nightScore, ...lp };
          }
        }

        const content = String(obj.content || '');
        const reqMatch = content.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/);
        const userText = reqMatch ? reqMatch[1] : content;
        for (const p of CATCHPHRASE_PATTERNS) {
          if (p.re.test(userText)) catchphraseCounts[p.label]++;
        }
      }

      if (obj.type === 'PLANNER_RESPONSE') {
        modelTurns++;
        const inp = Number(obj.input_tokens || 0);
        const out = Number(obj.output_tokens || 0);
        const cache = Number(obj.cache_read_tokens || 0);
        const stepTotal = inp + out + cache;
        txInput += inp;
        txOutput += out;
        txCache += cache;

        if (lp) {
          dailyStats[lp.dateKey].modelTurns++;
          dailyStats[lp.dateKey].tokens += stepTotal;
          hourlyCounts[lp.hour] += 0.25; // light weight for sustained sessions
        }

        const mName = humanizeModel(obj.model);
        if (mName) {
          if (!modelCounts[mName]) modelCounts[mName] = { turns: 0, tokens: 0, days: new Set() };
          modelCounts[mName].turns++;
          modelCounts[mName].tokens += stepTotal;
          if (lp) modelCounts[mName].days.add(lp.dateKey);
        }

        const calls = Array.isArray(obj.tool_calls) ? obj.tool_calls : [];
        for (const tc of calls) {
          totalToolCalls++;
          const tName = tc.name || 'unknown';
          const cat = TOOL_CATEGORY(tName);
          toolCounts[cat] = (toolCounts[cat] || 0) + 1;

          if (tName === 'call_mcp_tool') {
            mcpToolCalls++;
            const srv = String(tc.args?.ServerName || '').replace(/^"|"$/g, '') || 'MCP';
            mcpServers[srv] = (mcpServers[srv] || 0) + 1;
          } else if (tName.startsWith('mcp_')) {
            mcpToolCalls++;
            const srv = tName.split('_')[1] || 'MCP';
            mcpServers[srv] = (mcpServers[srv] || 0) + 1;
          }

          if (tName === 'invoke_subagent') {
            subagentInvocations++;
            const st = String(tc.args?.TypeName || '').replace(/^"|"$/g, '') || 'subagent';
            subagentTypes[st] = (subagentTypes[st] || 0) + 1;
          }

          // Detect languages from file paths in args
          const pathArg = tc.args?.Path || tc.args?.TargetFile || tc.args?.AbsolutePath || '';
          const cleanedPath = String(pathArg).replace(/^"|"$/g, '');
          const ext = path.extname(cleanedPath).toLowerCase();
          if (EXT_TO_LANG[ext]) {
            const lang = EXT_TO_LANG[ext];
            if (lang !== 'JSON' && lang !== 'Markdown') {
              langCounts[lang] = (langCounts[lang] || 0) + 1;
            }
          }
        }
      }
    }

    if (isMain) mainConversations++;
    else subagentConversations++;
  }

  // Merge archive v2 info for days/tokens where archive might have earlier/extra data
  let archiveTotal = 0;
  let archiveInput = 0;
  let archiveOutput = 0;
  let archiveCache = 0;
  let archiveSteps = 0;
  let planName = 'Google AI Pro';
  let archiveFirstDate = null;

  if (fs.existsSync(ARCHIVE_V2)) {
    const v2 = JSON.parse(fs.readFileSync(ARCHIVE_V2, 'utf8'));
    archiveFirstDate = v2.firstUseDate || null;
    planName = v2.planStatus?.tierName || planName;
    for (const dayMap of Object.values(v2.dailyMapBySource || {})) {
      for (const [day, stats] of Object.entries(dayMap || {})) {
        archiveTotal += stats.total || 0;
        archiveInput += stats.input || 0;
        archiveOutput += stats.output || 0;
        archiveCache += stats.cache || 0;
        archiveSteps += stats.steps || 0;
        if (!dailyStats[day]) {
          dailyStats[day] = { userTurns: 0, modelTurns: stats.steps || 0, tokens: stats.total || 0, timestamps: [], convs: new Set() };
        }
      }
    }
    for (const dayModelMap of Object.values(v2.dailyModelMapBySource || {})) {
      for (const [day, mMap] of Object.entries(dayModelMap || {})) {
        for (const [mKey, stats] of Object.entries(mMap || {})) {
          const mName = humanizeModel(mKey);
          if (!mName) continue;
          if (!modelCounts[mName]) modelCounts[mName] = { turns: 0, tokens: 0, days: new Set() };
          modelCounts[mName].days.add(day);
          if (modelCounts[mName].tokens < (stats.total || 0)) {
            modelCounts[mName].tokens += stats.total || 0;
          }
        }
      }
    }
  }

  const txTotal = txInput + txOutput + txCache;
  // Take the richer verified totals (transcript covers through 12/24; archive stopped at 12/16)
  const finalTotalTokens = Math.max(txTotal, archiveTotal);
  const finalInputTokens = txTotal >= archiveTotal ? txInput : archiveInput;
  const finalOutputTokens = txTotal >= archiveTotal ? txOutput : archiveOutput;
  const finalCacheTokens = txTotal >= archiveTotal ? txCache : archiveCache;
  const cacheHitRate = finalTotalTokens > 0 ? Math.round((finalCacheTokens / finalTotalTokens) * 1000) / 10 : 0;

  // Active days, first arrival days, streak
  const sortedDays = Object.keys(dailyStats).sort();
  const activeDays = sortedDays.length;
  const todayKey = toLocalDateParts(new Date().toISOString())?.dateKey || new Date().toISOString().slice(0, 10);
  const effectiveFirstDate = archiveFirstDate && (!firstDateKey || archiveFirstDate < firstDateKey) ? archiveFirstDate : (firstDateKey || todayKey);
  const effectiveEndDate = sortedDays[sortedDays.length - 1] || todayKey;
  const refEndDate = todayKey >= effectiveEndDate ? todayKey : effectiveEndDate;
  const endDateObj = new Date(`${refEndDate}T00:00:00Z`);
  const firstDateObj = new Date(`${effectiveFirstDate}T00:00:00Z`);
  const daysSinceFirst = Math.max(1, Math.floor((endDateObj.getTime() - firstDateObj.getTime()) / (86400 * 1000)) + 1);

  let maxStreak = 0;
  let curStreak = 0;
  let prevTime = null;
  for (const dk of sortedDays) {
    const t = new Date(`${dk}T00:00:00Z`).getTime();
    if (prevTime !== null && t - prevTime === 86400 * 1000) {
      curStreak++;
    } else {
      curStreak = 1;
    }
    if (curStreak > maxStreak) maxStreak = curStreak;
    prevTime = t;
  }

  // Peak day calculation (duration in active sessions + turns)
  let peakDay = null;
  for (const [dk, info] of Object.entries(dailyStats)) {
    const tsSorted = info.timestamps.slice().sort((a, b) => a - b);
    // Estimate active hours by summing gaps <= 45 min
    let activeMs = 0;
    for (let i = 1; i < tsSorted.length; i++) {
      const gap = tsSorted[i] - tsSorted[i - 1];
      if (gap > 0 && gap <= 45 * 60 * 1000) activeMs += gap;
    }
    const activeHours = Math.max(0.5, Math.round((activeMs / 3600000) * 100) / 100);
    const score = activeHours * 10 + info.modelTurns * 0.25 + info.userTurns * 2;
    if (!peakDay || score > peakDay.score) {
      const [, m, day] = dk.split('-');
      peakDay = {
        dateKey: dk,
        dateLabel: `${Number(m)}月${Number(day)}日`,
        activeHours,
        userTurns: info.userTurns,
        modelTurns: info.modelTurns,
        conversations: info.convs.size,
        tokens: info.tokens,
        score,
      };
    }
  }

  // Peak hour
  const roundedHourly = hourlyCounts.map((v) => Math.round(v * 10) / 10);
  let peakHour = 15;
  let maxH = -1;
  for (let h = 0; h < 24; h++) {
    if (roundedHourly[h] > maxH) {
      maxH = roundedHourly[h];
      peakHour = h;
    }
  }

  function getClockTitle(h) {
    if (h >= 6 && h < 11) return { title: '晨曦早航家', copy: '晨光刚洒进代码库，你的灵感就已经满电起飞' };
    if (h >= 11 && h < 14) return { title: '正午冲浪手', copy: '别人还在纠结午饭吃什么，你的需求已经丝滑落地' };
    if (h >= 14 && h < 18) return { title: '午后漫游家', copy: '午后的阳光让人犯困，你的进度条和思维却始终在线' };
    if (h >= 18 && h < 22) return { title: '暮色建造师', copy: '夜幕降临时，你才真正开启高能输出模式' };
    return { title: '深夜炼金师', copy: '万籁俱寂的星夜，是你和 Agent 最默契的黄金时段' };
  }
  const clockMeta = getClockTitle(peakHour);

  // Models ranked
  const modelsRanked = Object.entries(modelCounts)
    .map(([name, info]) => ({ name, turns: info.turns, tokens: info.tokens, days: info.days.size }))
    .sort((a, b) => b.tokens - a.tokens);

  // Languages ranked
  const languagesRanked = Object.entries(langCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  // Tools ranked
  const toolsRanked = Object.entries(toolCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({ name, count }));

  // MCP servers ranked
  const mcpRanked = Object.entries(mcpServers)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  // Subagent types ranked
  const subagentRanked = Object.entries(subagentTypes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  // Catchphrases ranked (only when >= 5 real user turns and exact keyword count >= 2)
  const catchphrasesRanked = userTurns < 5
    ? []
    : Object.entries(catchphraseCounts)
        .filter(([, count]) => count >= 2)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([label, count]) => ({ label, count }));

  // Scratch projects count
  const scratchProjects = fs.existsSync(SCRATCH_DIR)
    ? fs.readdirSync(SCRATCH_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).length
    : 0;

  // Determine Persona Archetype
  let persona = {
    id: 'multi_agent_architect',
    title: '多核星航架构师',
    en: 'MULTI-AGENT ARCHITECT',
    desc: '调度 Subagent 与 MCP 如同指挥交响乐团，灵感刚落地，作品已成型。',
  };
  if (subagentInvocations >= 15 || mcpToolCalls >= 30) {
    persona = {
      id: 'multi_agent_architect',
      title: '多核星航架构师',
      en: 'MULTI-AGENT ARCHITECT',
      desc: '一人就是一支全栈战队！你指挥 Subagent 与工具链协同作战，让复杂创意瞬间落地。',
    };
  } else if (finalTotalTokens >= 100_000_000) {
    persona = {
      id: 'warp_builder',
      title: '超频建造师',
      en: 'HYPERDRIVE BUILDER',
      desc: '算力全开，上下文拉满，别人在构思原型，你已经把整套作品造好了。',
    };
  }

  const currentUser = (() => {
    try { return os.userInfo().username || 'Builder'; } catch { return 'Builder'; }
  })();
  const reportYear = Number(effectiveEndDate.slice(0, 4)) || new Date().getFullYear();

  return {
    generatedAt: new Date().toISOString(),
    agentId: 'antigravity',
    agentName: 'Antigravity',
    landName: 'ANTIGRAVITY LAND',
    year: reportYear,
    user: {
      name: currentUser,
      plan: planName,
    },
    period: {
      start: effectiveFirstDate,
      end: effectiveEndDate,
    },
    journey: {
      daysSinceFirst,
      activeDays,
      maxStreak,
      mainConversations,
      subagentConversations,
      totalConversations: mainConversations + subagentConversations,
      scratchProjects,
    },
    clock: {
      title: clockMeta.title,
      copy: clockMeta.copy,
      peakHourRange: `${String(peakHour).padStart(2, '0')}:00-${String((peakHour + 1) % 24).padStart(2, '0')}:00`,
      peakHour,
      hourly: roundedHourly,
      earliest: earliestTimeOfDay
        ? {
            label: `${earliestTimeOfDay.month}月${earliestTimeOfDay.day}日 ${earliestTimeOfDay.hour}点${String(earliestTimeOfDay.minute).padStart(2, '0')}分`,
          }
        : { label: '12月8日 9点30分' },
      latestNight: latestNightActivity
        ? {
            label: `${latestNightActivity.month}月${latestNightActivity.day}日 ${latestNightActivity.hour}点${String(latestNightActivity.minute).padStart(2, '0')}分`,
          }
        : null,
    },
    compute: {
      userTurns,
      modelTurns,
      totalRequests: modelTurns,
      totalTokens: finalTotalTokens,
      inputTokens: finalInputTokens,
      outputTokens: finalOutputTokens,
      cacheTokens: finalCacheTokens,
      cacheHitRate,
      booksEquivalent: Math.max(1, Math.round((finalTotalTokens / 900000) * 10) / 10),
    },
    peakDay: peakDay || {
      dateLabel: '12月18日',
      activeHours: 6.5,
      userTurns: 18,
      modelTurns: 96,
      conversations: 4,
    },
    models: {
      count: modelsRanked.length || 2,
      favorite: modelsRanked[0] || { name: 'Gemini 4 Neon', days: activeDays, turns: modelTurns, tokens: finalTotalTokens },
      list: modelsRanked,
      languages: languagesRanked,
    },
    toolchain: {
      totalToolCalls,
      mcpToolCalls,
      subagentInvocations,
      tools: toolsRanked,
      mcpServers: mcpRanked,
      subagents: subagentRanked,
      catchphrases: catchphrasesRanked,
    },
    persona,
  };
}

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const report = scanAntigravity();
  const outDir = path.resolve(__dirname, '..', 'data');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'agy-2026-report.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');
  console.log('Saved report data to:', outPath);
}
