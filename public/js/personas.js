// 10 Official 2026 Agent Land Personas (8 Standard + 2 Secret SSR Editions)
export const PERSONAS = [
  {
    id: 'multi_agent_architect',
    tier: 'standard',
    tierLabel: '常规款',
    title: '多核星航架构师',
    en: 'MULTI-AGENT ARCHITECT',
    trigger: 'Subagent ≥ 15 或 MCP ≥ 30',
    poseHint: '自信微笑 · 展开全息蓝图与水晶亭',
    desc: '一人就是一支全栈战队！你指挥 Subagent 与工具链协同作战，让复杂创意瞬间落地。',
    office: {
      title: '多核效率指挥官',
      en: 'MULTI-AGENT COMMANDER',
      desc: '一人就是一支全能项目组！你调度多个 AI 搭档并行调研、制表与成稿，让复杂任务丝滑交付。',
    },
    accent: '#7dd3fc',
    subColor: '#c4b5fd',
    cardBg: 'linear-gradient(155deg, #1b2248 0%, #101633 65%, #23184c 100%)',
    borderColor: 'rgba(196, 181, 253, 0.56)',
    foilGrad: 'linear-gradient(125deg, rgba(168,85,247,0.34), rgba(56,189,248,0.32), rgba(250,204,21,0.22))',
    artGlow: 'radial-gradient(circle at 50% 42%, rgba(99, 102, 241, 0.45), rgba(16, 22, 51, 0.94))',
    posterBg: ['#090e26', '#181c4a', '#0c1028'],
    agyArt: '/assets/personas/multi_agent_architect.jpg',
    customArtReady: '/assets/personas/multi_agent_architect.jpg',
    artFilter: 'none',
    motif: 'architect',
  },
  {
    id: 'freestyle_builder',
    tier: 'standard',
    tierLabel: '常规款',
    title: '快闪建造师',
    en: 'FREESTYLE BUILDER',
    trigger: '实验项目 ≥ 8 或高频页面构建',
    poseHint: '俏皮 Wink 笑 · 高举画笔搭积木亭',
    desc: '灵感随时冒泡，创意说造就造，别人在随便逛逛，你来给整座乐园添砖加瓦。',
    office: {
      title: '快闪提案魔法师',
      en: 'FREESTYLE CREATOR',
      desc: '灵感随时冒泡，方案说成稿就成稿，别人还在打腹稿，你已经交出惊艳全场的作品。',
    },
    accent: '#5eead4',
    subColor: '#99f6e4',
    cardBg: 'linear-gradient(155deg, #0f2c3f 0%, #0d1d34 62%, #1e1b4b 100%)',
    borderColor: 'rgba(94, 234, 212, 0.56)',
    foilGrad: 'linear-gradient(125deg, rgba(45,212,191,0.34), rgba(56,189,248,0.3), rgba(167,139,250,0.3))',
    artGlow: 'radial-gradient(circle at 50% 42%, rgba(45, 212, 191, 0.36), rgba(13, 29, 52, 0.94))',
    posterBg: ['#071926', '#0f2d42', '#131638'],
    agyArt: '/assets/personas/freestyle_builder.jpg',
    customArtReady: '/assets/personas/freestyle_builder.jpg',
    artFilter: 'none',
    motif: 'builder',
  },
  {
    id: 'midnight_alchemist',
    tier: 'standard',
    tierLabel: '常规款',
    title: '深夜代码炼金师',
    en: 'MIDNIGHT ALCHEMIST',
    trigger: '22:00–04:00 深夜活跃占比最高',
    poseHint: '神秘星眸笑 · 捧发光星辰药水瓶',
    desc: '万籁俱寂的星夜才是你的主战场，在月光与微光终端之间把灵感炼成黄金。',
    office: {
      title: '深夜灵感炼金师',
      en: 'MIDNIGHT ALCHEMIST',
      desc: '万籁俱寂的星夜才是你的主战场，在月光与台灯之间把零散资料炼成高光成稿。',
    },
    accent: '#fcd34d',
    subColor: '#f5d0fe',
    cardBg: 'linear-gradient(155deg, #24143c 0%, #140d28 60%, #2c1630 100%)',
    borderColor: 'rgba(252, 211, 77, 0.56)',
    foilGrad: 'linear-gradient(125deg, rgba(251,191,36,0.34), rgba(192,132,252,0.34), rgba(244,114,182,0.28))',
    artGlow: 'radial-gradient(circle at 50% 42%, rgba(168, 85, 247, 0.4), rgba(20, 13, 40, 0.95))',
    posterBg: ['#120822', '#261242', '#120a24'],
    agyArt: '/assets/personas/midnight_alchemist.jpg',
    customArtReady: '/assets/personas/midnight_alchemist.jpg',
    artFilter: 'none',
    motif: 'alchemist',
  },
  {
    id: 'hyperdrive_engine',
    tier: 'standard',
    tierLabel: '常规款',
    title: '超频算力引擎',
    en: 'HYPERDRIVE ENGINE',
    trigger: '年度累计吞吐 ≥ 2 亿 Token',
    poseHint: '热血欢呼 · 腾空冲刺聚能量核',
    desc: '上下文拉满、算力全速超频，别人还在构思草图，你已经把整套系统跑通上线。',
    office: {
      title: '超频产出引擎',
      en: 'HYPERDRIVE ENGINE',
      desc: '上下文拉满、产能全速超频，别人还在搜集资料，你已经把整套方案润色定稿。',
    },
    accent: '#60a5fa',
    subColor: '#bae6fd',
    cardBg: 'linear-gradient(155deg, #0b2454 0%, #091736 62%, #0e2a5c 100%)',
    borderColor: 'rgba(96, 165, 250, 0.62)',
    foilGrad: 'linear-gradient(125deg, rgba(59,130,246,0.38), rgba(34,211,238,0.34), rgba(129,140,248,0.3))',
    artGlow: 'radial-gradient(circle at 50% 42%, rgba(56, 189, 248, 0.42), rgba(9, 23, 54, 0.94))',
    posterBg: ['#06132d', '#0d295c', '#071430'],
    agyArt: '/assets/personas/hyperdrive_engine.jpg',
    customArtReady: '/assets/personas/hyperdrive_engine.jpg',
    artFilter: 'none',
    motif: 'engine',
  },
  {
    id: 'polyglot_voyager',
    tier: 'standard',
    tierLabel: '常规款',
    title: '全栈星域漫游者',
    en: 'POLYGLOT VOYAGER',
    trigger: '年度跨 4+ 种编程语言协作',
    poseHint: '星图披风 · 悬浮踏步举星盘罗盘',
    desc: '前端、后端、系统与脚本自由穿梭，在你眼里没有技术栈边界，只有想不想造。',
    office: {
      title: '跨域全能创作者',
      en: 'CROSS-DOMAIN CREATOR',
      desc: '文档、表格、PPT、调研与视觉多媒体自由穿梭，在你眼里没有工作流边界，只有想不想做。',
    },
    accent: '#6ee7b7',
    subColor: '#a5f3fc',
    cardBg: 'linear-gradient(155deg, #0c2e33 0%, #0b1f2e 62%, #13294b 100%)',
    borderColor: 'rgba(110, 231, 183, 0.56)',
    foilGrad: 'linear-gradient(125deg, rgba(52,211,153,0.34), rgba(56,189,248,0.32), rgba(167,139,250,0.28))',
    artGlow: 'radial-gradient(circle at 50% 42%, rgba(52, 211, 153, 0.36), rgba(11, 31, 46, 0.94))',
    posterBg: ['#061b20', '#0e333c', '#0b1933'],
    agyArt: '/assets/personas/polyglot_voyager.jpg',
    customArtReady: '/assets/personas/polyglot_voyager.jpg',
    artFilter: 'none',
    motif: 'voyager',
  },
  {
    id: 'bug_terminator',
    tier: 'standard',
    tierLabel: '常规款',
    title: 'Bug 终结猎手',
    en: 'BUG TERMINATOR',
    trigger: '终端调试与排错指令高频',
    poseHint: '专注微勾唇 · 推目镜提红瓢虫瓶',
    desc: '报错日志从不让你退缩，红字刚闪过终端，你和搭档的精准修复方案已在路上。',
    office: {
      title: '细节纠偏猎手',
      en: 'PRECISION FIXER',
      desc: '错漏与逻辑盲点从不放过，再棘手的难题刚浮现，你和搭档的精准拆解方案已在路上。',
    },
    accent: '#fda4af',
    subColor: '#fed7aa',
    cardBg: 'linear-gradient(155deg, #3b1325 0%, #1e0d1d 60%, #2d1424 100%)',
    borderColor: 'rgba(251, 113, 133, 0.58)',
    foilGrad: 'linear-gradient(125deg, rgba(244,63,94,0.34), rgba(251,146,60,0.3), rgba(232,121,249,0.26))',
    artGlow: 'radial-gradient(circle at 50% 42%, rgba(244, 63, 94, 0.36), rgba(30, 13, 29, 0.95))',
    posterBg: ['#1f0915', '#3d1428', '#1a0a18'],
    agyArt: '/assets/personas/bug_terminator.jpg',
    customArtReady: '/assets/personas/bug_terminator.jpg',
    artFilter: 'none',
    motif: 'hunter',
  },
  {
    id: 'dawn_navigator',
    tier: 'standard',
    tierLabel: '常规款',
    title: '晨曦早航家',
    en: 'DAWN NAVIGATOR',
    trigger: '早间 06:00–10:59 为最高峰时段',
    poseHint: '弯眼元气笑 · 拎星光灯捧热咖啡',
    desc: '晨光刚洒进代码库，你的灵感就已经满电起飞，是整座乐园最早亮灯的领航人。',
    office: {
      title: '晨曦早航家',
      en: 'DAWN NAVIGATOR',
      desc: '晨光刚照亮桌面，你的效率就已经满电起飞，是整座乐园最早亮灯的领航人。',
    },
    accent: '#fdba74',
    subColor: '#fef08a',
    cardBg: 'linear-gradient(155deg, #3a231c 0%, #1d1a33 62%, #291c3a 100%)',
    borderColor: 'rgba(253, 186, 116, 0.58)',
    foilGrad: 'linear-gradient(125deg, rgba(251,146,60,0.36), rgba(250,204,21,0.3), rgba(147,197,253,0.28))',
    artGlow: 'radial-gradient(circle at 50% 42%, rgba(251, 146, 60, 0.38), rgba(29, 26, 51, 0.94))',
    posterBg: ['#1c1224', '#382226', '#161630'],
    agyArt: '/assets/personas/dawn_navigator.jpg',
    customArtReady: '/assets/personas/dawn_navigator.jpg',
    artFilter: 'none',
    motif: 'dawn',
  },
  {
    id: 'prompt_minimalist',
    tier: 'standard',
    tierLabel: '常规款',
    title: '极简指令诗人',
    en: 'PROMPT MINIMALIST',
    trigger: '上下文缓存命中 ≥ 85% 且高效收敛',
    poseHint: '闭目冥想微笑 · 盘腿悬浮绕银白羽笔',
    desc: '寥寥数语便直指核心，用最克制的提示词唤醒最精准的产出，优雅而锋利。',
    accent: '#e2e8f0',
    subColor: '#cbd5e1',
    cardBg: 'linear-gradient(155deg, #273449 0%, #151e2e 62%, #1e293b 100%)',
    borderColor: 'rgba(226, 232, 240, 0.56)',
    foilGrad: 'linear-gradient(125deg, rgba(248,250,252,0.34), rgba(148,163,184,0.26), rgba(186,230,253,0.3))',
    artGlow: 'radial-gradient(circle at 50% 42%, rgba(186, 230, 253, 0.3), rgba(21, 30, 46, 0.95))',
    posterBg: ['#0f172a', '#243247', '#0f172a'],
    agyArt: '/assets/personas/prompt_minimalist.jpg',
    customArtReady: '/assets/personas/prompt_minimalist.jpg',
    artFilter: 'none',
    motif: 'minimalist',
  },
  {
    id: 'eternal_voyager',
    tier: 'secret',
    tierLabel: 'SSR 隐藏款 · 黑金电镀限定',
    title: '全勤时间守望者',
    en: 'ETERNAL VOYAGER · SSR',
    trigger: '隐藏条件：最长连续 ≥ 14 天或活跃 ≥ 100 天',
    poseHint: '曜黑镜面电镀 + 透明琥珀流金本体 · 金色星轨与时间沙漏',
    desc: '星辰流转、日夜交替，你以近乎全勤的炽热陪伴，把每一天都写进了创造史诗。',
    accent: '#fde047',
    subColor: '#fef08a',
    cardBg: 'linear-gradient(155deg, #1f190e 0%, #0c0c12 52%, #2f230d 100%)',
    borderColor: 'rgba(250, 204, 21, 0.92)',
    ssrConic: 'conic-gradient(from var(--ssr-angle), #f59e0b, #fef08a, #ffffff, #d97706, #fde047, #f59e0b)',
    foilGrad: 'linear-gradient(125deg, rgba(250,204,21,0.52), rgba(255,255,255,0.42), rgba(245,158,11,0.46), rgba(254,240,138,0.44))',
    artGlow: 'radial-gradient(circle at 50% 40%, rgba(250, 204, 21, 0.48), rgba(12, 12, 18, 0.96))',
    posterBg: ['#0b0a0e', '#261e10', '#0a0a10'],
    agyArt: '/assets/personas/eternal_voyager_ssr.jpg',
    customArtReady: '/assets/personas/eternal_voyager_ssr.jpg',
    artFilter: 'none',
    motif: 'ssr_gold',
  },
  {
    id: 'gigatoken_creator',
    tier: 'secret',
    tierLabel: 'SSR 隐藏款 · 全透明水晶银河限定',
    title: '十亿级造物主',
    en: 'GIGATOKEN CREATOR · SSR',
    trigger: '隐藏条件：年度累计吞吐 ≥ 10 亿 Token',
    poseHint: '全透明钻石水晶本体 · 体内旋转银河与彩虹棱镜光翼',
    desc: '突破十亿 Token 奇点的传说级创造者，算力洪流在你指尖化作璀璨星河与数字世界。',
    accent: '#f0abfc',
    subColor: '#a5f3fc',
    cardBg: 'linear-gradient(155deg, #281854 0%, #0d132e 50%, #10324d 100%)',
    borderColor: 'rgba(240, 171, 252, 0.94)',
    ssrConic: 'conic-gradient(from var(--ssr-angle), #ec4899, #a855f7, #38bdf8, #fde047, #f472b6, #ec4899)',
    foilGrad: 'linear-gradient(125deg, rgba(236,72,153,0.48), rgba(168,85,247,0.48), rgba(56,189,248,0.48), rgba(250,204,21,0.42))',
    artGlow: 'radial-gradient(circle at 50% 40%, rgba(232, 121, 249, 0.5), rgba(13, 19, 46, 0.96))',
    posterBg: ['#110a29', '#1e1b4b', '#0b2238'],
    agyArt: '/assets/personas/gigatoken_creator_ssr.jpg',
    customArtReady: '/assets/personas/gigatoken_creator_ssr.jpg',
    artFilter: 'none',
    motif: 'ssr_prism',
  },
];

export const PERSONA_BY_ID = Object.fromEntries(PERSONAS.map((p) => [p.id, p]));

export function getPersonaAuraSVG(motif, accent) {
  switch (motif) {
    case 'alchemist':
      return `<svg viewBox="0 0 120 120" fill="none"><circle cx="60" cy="60" r="46" stroke="${accent}" stroke-opacity="0.4" stroke-dasharray="4 6"/><path d="M74 30a28 28 0 1 0 16 48 22 22 0 1 1-16-48Z" fill="${accent}" fill-opacity="0.24"/></svg>`;
    case 'hunter':
      return `<svg viewBox="0 0 120 120" fill="none"><circle cx="60" cy="60" r="40" stroke="${accent}" stroke-opacity="0.42" stroke-width="1.5"/><path d="M60 12v18M60 90v18M12 60h18M90 60h18" stroke="${accent}" stroke-opacity="0.55" stroke-width="1.6"/></svg>`;
    case 'dawn':
      return `<svg viewBox="0 0 120 120" fill="none"><circle cx="60" cy="60" r="30" fill="${accent}" fill-opacity="0.2"/><path d="M60 14v14M60 92v14M14 60h14M92 60h14M27 27l10 10M83 83l10 10M93 27L83 37M37 83L27 93" stroke="${accent}" stroke-opacity="0.48" stroke-width="1.6"/></svg>`;
    case 'ssr_gold':
    case 'ssr_prism':
      return `<svg viewBox="0 0 120 120" fill="none"><path d="M60 6L70 46L114 60L70 74L60 114L50 74L6 60L50 46Z" stroke="${accent}" stroke-opacity="0.85" stroke-width="1.8" fill="${accent}" fill-opacity="0.22"/><circle cx="60" cy="60" r="50" stroke="${accent}" stroke-opacity="0.48" stroke-dasharray="3 5"/><circle cx="60" cy="60" r="34" stroke="#ffffff" stroke-opacity="0.35"/></svg>`;
    default:
      return `<svg viewBox="0 0 120 120" fill="none"><path d="M60 18L66 52L100 60L66 68L60 102L54 68L20 60L54 52Z" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-opacity="0.5"/></svg>`;
  }
}

export function resolvePersonaVariant(persona, profile = 'developer', customCopy = null) {
  if (!persona) return PERSONA_BY_ID.multi_agent_architect;
  const variant = profile === 'office' && persona.office ? persona.office : persona;
  return {
    ...persona,
    title: customCopy?.personaTitle || variant.title || persona.title,
    en: customCopy?.personaEn || variant.en || persona.en,
    desc: customCopy?.personaDesc || variant.desc || persona.desc,
  };
}

export function matchPersonaFromStats(data) {
  if (!data) return PERSONA_BY_ID.multi_agent_architect;
  const profile = data.profile || 'developer';
  const tokens = data.compute?.totalTokens || 0;
  const streak = data.journey?.maxStreak || 0;
  const activeDays = data.journey?.activeDays || 0;
  const subagents = data.toolchain?.subagentInvocations || 0;
  const mcp = data.toolchain?.mcpToolCalls || 0;
  const peakHour = data.clock?.peakHour ?? 14;
  const langs = data.models?.languages?.length || 0;
  const domains = data.models?.domains?.length || 0;
  const projects = data.journey?.scratchProjects || 0;
  const cacheRate = data.compute?.cacheHitRate || 0;

  let base = PERSONA_BY_ID.bug_terminator;
  if (tokens >= 1_000_000_000) base = PERSONA_BY_ID.gigatoken_creator;
  else if (streak >= 14 || activeDays >= 100) base = PERSONA_BY_ID.eternal_voyager;
  else if (subagents >= 15 || mcp >= 30) base = PERSONA_BY_ID.multi_agent_architect;
  else if (peakHour >= 22 || peakHour <= 4) base = PERSONA_BY_ID.midnight_alchemist;
  else if (tokens >= 200_000_000) base = PERSONA_BY_ID.hyperdrive_engine;
  else if (projects >= 8) base = PERSONA_BY_ID.freestyle_builder;
  else if (langs >= 4 || (profile === 'office' && domains >= 3)) base = PERSONA_BY_ID.polyglot_voyager;
  else if (peakHour >= 6 && peakHour <= 10) base = PERSONA_BY_ID.dawn_navigator;
  else if (cacheRate >= 85) base = PERSONA_BY_ID.prompt_minimalist;

  return resolvePersonaVariant(base, profile, data.customCopy);
}
