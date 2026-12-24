import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { detectInstalledAgents, scanAgentUsage } from './scanners.mjs';
import { PERSONAS, PERSONA_BY_ID, matchPersonaFromStats } from '../public/js/personas.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(PROJECT_ROOT, 'data');
const ART_SPECS_PATH = path.join(DATA_DIR, 'persona-art-specs.json');

const AGENT_THEMES_SUMMARY = [
  { id: 'antigravity', name: 'Antigravity', land: 'Antigravity Land', style: '统一官方 AGY 星辰萌宠（10 款满图鉴盲盒）' },
  { id: 'claude', name: 'Claude Code', land: 'Claude Valley', style: '统一官方 AGY 星辰萌宠（10 款满图鉴盲盒）' },
  { id: 'codex', name: 'Codex', land: 'Codex Lab Park', style: '统一官方 AGY 星辰萌宠（10 款满图鉴盲盒）' },
  { id: 'cursor', name: 'Cursor', land: 'Cursor City', style: '统一官方 AGY 星辰萌宠（10 款满图鉴盲盒）' },
  { id: 'gemini', name: 'Gemini CLI', land: 'Gemini Skypark', style: '统一官方 AGY 星辰萌宠（10 款满图鉴盲盒）' },
  { id: 'trae', name: 'TRAE / Custom', land: 'TRAE Land', style: '统一官方 AGY 星辰萌宠（10 款满图鉴盲盒）' },
];

const server = new McpServer({
  name: 'agent-annual-report',
  version: '1.0.0',
});

server.tool(
  'list_detected_agents',
  '检测本机已安装并留有本地日志目录的主流 AI Agent（仅检测路径，不读取代码）。',
  {},
  async () => {
    const agents = detectInstalledAgents();
    return {
      content: [{ type: 'text', text: JSON.stringify({ detectedAgents: agents }, null, 2) }],
    };
  }
);

server.tool(
  'list_themes_and_personas',
  '列出全部 6 大内置 Agent 视觉皮肤与 10 种年度角色盲盒（8 常规款 + 2 SSR 隐藏款），包含各角色的表情、动作、职业穿搭与隐藏款限定材质设定，方便带生图能力的 Agent 定制专属角色立绘。',
  {},
  async () => {
    let artSpecs = null;
    if (fs.existsSync(ART_SPECS_PATH)) {
      artSpecs = JSON.parse(fs.readFileSync(ART_SPECS_PATH, 'utf8'));
    }
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              agents: AGENT_THEMES_SUMMARY,
              personas: PERSONAS.map((p) => ({
                id: p.id,
                tier: p.tier,
                title: p.title,
                en: p.en,
                trigger: p.trigger,
                poseHint: p.poseHint,
                desc: p.desc,
              })),
              artSpecs: artSpecs?.personas || [],
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

server.tool(
  'scan_agent_usage',
  '在本地离线安全扫描指定 AI Agent（antigravity / claude / codex / cursor / git）的使用元数据，返回年度统计 JSON 与自动匹配的 10 款年度角色之一（严禁读取或上传任何源码）。',
  {
    agent_type: z.enum(['antigravity', 'claude', 'codex', 'cursor', 'gemini', 'trae', 'git']).default('antigravity'),
    year: z.number().int().min(2020).max(2035).optional(),
    custom_dir: z.string().optional().describe('可选：自定义日志目录或 Git 仓库绝对路径'),
  },
  async ({ agent_type, year, custom_dir }) => {
    const report = scanAgentUsage(agent_type, { year, customDir: custom_dir, repoPath: custom_dir });
    const artSpecs = fs.existsSync(ART_SPECS_PATH) ? JSON.parse(fs.readFileSync(ART_SPECS_PATH, 'utf8')) : null;
    const matchedSpec = artSpecs?.personas?.find((p) => p.id === report.persona?.id) || null;

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              report,
              matchedArtSpec: matchedSpec,
              privacyNote: 'Local metadata scan only. Zero source code or secrets were read.',
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

server.tool(
  'generate_annual_report',
  '将扫描结果或 Agent 自行整理/定制的年度数据 JSON 注入交互式 2026 Agent Land 电影级网页，支持切换 Agent 形象皮肤与 10 种年度角色（或传入自定义角色称号/评语），返回可立即预览的链接与数据文件路径。',
  {
    agent_id: z.string().default('antigravity').describe('Agent 标识（如 antigravity / claude / codex / cursor / gemini / trae / windsurf 或任意自定义名称）'),
    agent_name: z.string().optional().describe('可选：自定义 Agent 显示名，会自动同步到网页左上角与隐私说明'),
    land_name: z.string().optional().describe('可选：自定义乐园名称（如 Windsurf Bay / MyAgent Land），会自动同步到网页左上角、封面大标题与海报'),
    report_json: z.string().optional().describe('可选：完整年度统计 JSON 字符串；留空则自动执行本机扫描'),
    persona_id: z.string().optional().describe('可选：指定 10 种内置角色 ID 之一'),
    custom_persona: z
      .object({
        title: z.string(),
        en: z.string(),
        desc: z.string(),
      })
      .optional()
      .describe('可选：由调用方 Agent 现场创作的专属年度角色称号与走心评语'),
    port: z.number().int().default(4176),
  },
  async ({ agent_id, agent_name, land_name, report_json, persona_id, custom_persona, port }) => {
    let report = report_json ? JSON.parse(report_json) : scanAgentUsage(agent_id);
    const matched = persona_id && PERSONA_BY_ID[persona_id] ? PERSONA_BY_ID[persona_id] : matchPersonaFromStats(report);
    report.agentId = agent_id;
    if (agent_name) report.agentName = agent_name;
    if (land_name) report.landName = land_name;
    report.persona = custom_persona
      ? { id: matched.id, tier: matched.tier, ...custom_persona }
      : { id: matched.id, tier: matched.tier, title: matched.title, en: matched.en, desc: matched.desc };

    fs.mkdirSync(DATA_DIR, { recursive: true });
    const outPath = path.join(DATA_DIR, 'agy-2026-report.json');
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');

    const previewUrl = `http://127.0.0.1:${port}/index.html?agent=${agent_id}&persona=${matched.id}`;
    const showcaseUrl = `http://127.0.0.1:${port}/showcase.html`;
    const personasUrl = `http://127.0.0.1:${port}/personas.html`;

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              ok: true,
              dataFile: outPath,
              matchedPersona: report.persona,
              urls: {
                report: previewUrl,
                finaleCard: `${previewUrl}&stage=7`,
                showcase: showcaseUrl,
                personaCatalog: personasUrl,
              },
              hint: `确保本地预览服务已启动：node "${path.join(PROJECT_ROOT, 'server.mjs')}"`,
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
