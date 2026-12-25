import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard, AudioWaveform, Bot, Workflow, GitMerge, Layers,
  Library, FlaskConical, Cpu, Settings, Plus, X, Copy, Terminal, Search, GripVertical,
} from 'lucide-react';
import type { PageKey, Agent, AgentCategory, Skill } from '../../types';
import { AGENT_CATEGORY_LABEL, AGENT_STATUS_LABEL } from '../../types';
import { useApp } from '../../store/AppContext';
import { TOOLS } from '../../data/tools';
import { SKILLS, skillById } from '../../data/skills';
import '../tianquan/tianquan.css';
import './agents.css';

/* ═══ 智能体广场（沉浸式 · theme-lab 双主题）═══
 * 卡片网格（ARTEX 式：图标/名称/徽标/统计/能力计数）+ 右侧详情抽屉
 * （概览 / 系统提示词 / 工具 / Skill / MCP 五栏，点击卡片展开）。
 * 数据沿用 AGENTS_BASE（经 store，含 Zcode 发布态）；MCP 与系统提示词
 * 由现有字段确定性推导生成（演示 mock，禁接真实数据）。 */

const NAV: { label: string; items: { key: PageKey; name: string; icon: typeof LayoutDashboard }[] }[] = [
  { label: '总览', items: [{ key: 'dashboard', name: '态势指挥大屏', icon: LayoutDashboard }] },
  {
    label: '智能协同',
    items: [
      { key: 'tianquan', name: '天权助手', icon: AudioWaveform },
      { key: 'agents', name: '智能体广场', icon: Bot },
      { key: 'skills', name: 'Skill 中心', icon: Workflow },
    ],
  },
  {
    label: '数据与多模态',
    items: [
      { key: 'datafusion', name: '数据融合中心', icon: GitMerge },
      { key: 'multimodal', name: '多模态中心', icon: Layers },
      { key: 'knowledge', name: '知识库', icon: Library },
    ],
  },
  {
    label: '运营管理',
    items: [
      { key: 'evaluation', name: '评测与进化', icon: FlaskConical },
      { key: 'models', name: '模型与工具', icon: Cpu },
      { key: 'admin', name: '系统管理', icon: Settings },
    ],
  },
];

const KB_NAME: Record<string, string> = {
  'kb-law': '法律法规库', 'kb-spec': '业务规范库', 'kb-guide': '内部操作指南库',
  'kb-case': '办案规范库', 'kb-doc': '文档知识库',
};

/* MCP 服务 mock：按 id hash 稳定取 1~2 项（演示数据） */
const MCP_POOL = [
  { name: '警情库 MCP', desc: '110 接报与警情记录只读接入（模拟）', tools: 6 },
  { name: '案件卷宗 MCP', desc: '案件与材料文档检索服务（模拟）', tools: 4 },
  { name: '视频巡检 MCP', desc: '巡检视频流抽帧与事件查询（模拟）', tools: 5 },
  { name: '时空 GIS MCP', desc: '地址归一与时空碰撞分析服务（模拟）', tools: 3 },
  { name: '法规检索 MCP', desc: '法律法规条文检索服务（模拟）', tools: 2 },
  { name: '模型网关 MCP', desc: '内部模型路由与用量上报（模拟）', tools: 3 },
];
function mcpsOf(a: Agent) {
  let h = 0;
  for (let i = 0; i < a.id.length; i++) h = (h * 31 + a.id.charCodeAt(i)) >>> 0;
  const n = 1 + (h % 2);
  return Array.from({ length: n }, (_, k) => MCP_POOL[Math.floor(h / 7 ** k) % MCP_POOL.length]);
}

/* 系统提示词：由现有字段确定性生成（演示 mock） */
function buildPrompt(a: Agent, tools: string[], skills: string[], kbs: string[]): string {
  return [
    '# 角色定义',
    `你是「${a.name}」（${a.role}），北京公安多智能体协同平台"天权"体系中的${a.isMaster ? '总控智能体' : '专业子智能体'}。`,
    '',
    '# 职责范围',
    ...a.duties.map((d, i) => `${i + 1}. ${d}`),
    '',
    '# 可用能力',
    `- 工具（${tools.length}）：${tools.join('、') || '无'}`,
    `- 技能（${skills.length}）：${skills.join('、') || '无'}`,
    `- 知识库（${kbs.length}）：${kbs.join('、') || '无'}`,
    '',
    '# 工作规范',
    '- 结论先行、要点分明，使用规范警务用语；',
    '- 引用数据一律标注来源与时间范围，不臆造数值；',
    a.isMaster
      ? '- 关键节点（派单 / 定稿 / 归档）必须请求人工确认，对子智能体输出做一致性核验。'
      : '- 超出职责范围的请求交回总控智能体协调，不越权处置。',
    '',
    '# 环境约束',
    `当前为演示环境（${a.modelId}），所有数据均为本地模拟，禁止连接真实公安数据源；输出中涉及的个人信息一律脱敏。`,
  ].join('\n');
}

const CAT_TILE: Record<AgentCategory, string> = {
  manage: 'linear-gradient(135deg,#3D5AFE,#7B9CFF)',
  business: 'linear-gradient(135deg,#D97706,#FBBF24)',
  data: 'linear-gradient(135deg,#0891B2,#22D3EE)',
  dev: 'linear-gradient(135deg,#7C3AED,#A78BFA)',
  multimodal: 'linear-gradient(135deg,#0D9488,#2DD4BF)',
  knowledge: 'linear-gradient(135deg,#6366F1,#A5B4FC)',
};

/* ═══ AI 研发模式：需求 → agent.yaml + 系统提示词 + Skill 装配（确定性 mock）═══
 * agent.yaml 是声明式配置（平台运行时解析），systemPrompt 指针指向的文件才是模型输入。 */
const AI_STEPS = [
  '解析需求，比对平台智能体规范（tianquan/v1）',
  '起草 agent.yaml（职责 / 护栏 / 装配清单）',
  '生成系统提示词 prompts/system.md',
  '从技能库匹配并装配 Skill',
  '自检：Schema 校验 + 黄金样本 6 项用例',
];

function pickSkillsFor(req: string): Skill[] {
  const words = req.toLowerCase().split(/[，,、。；;\s]+/).filter((w) => w.length > 1);
  const hit = SKILLS.filter((s) => words.some((w) => s.name.includes(w) || s.intro.includes(w)));
  return (hit.length >= 2 ? hit : [...hit, ...SKILLS.filter((s) => !hit.includes(s))]).slice(0, 2);
}

interface AiSpec { name: string; role: string; cat: AgentCategory; duties: string[]; skills: Skill[]; kbIds: string[]; toolIds: string[]; }
function buildAiSpec(req: string): AiSpec {
  const r = req.trim();
  const cat: AgentCategory = /视频|图像|照片|录音|话术/.test(r) ? 'multimodal'
    : /法规|法条|条文|处置/.test(r) ? 'knowledge'
    : /数据|查询|统计|SQL|趋势/.test(r) ? 'data' : 'business';
  /* 命名：关键词优先给规范名，否则取首短语截断，避免句子拦腰截断的观感 */
  const name = /重复/.test(r) ? '重复警情簇研判智能体'
    : /视频|监控/.test(r) ? '视频事件分析智能体'
    : /趋势|统计/.test(r) ? '警情趋势分析智能体'
    : /诈骗|电诈/.test(r) ? '电诈预警研判智能体'
    : ((r.split(/[，,。；;、]/)[0] || '').slice(0, 8) || '业务专项') + '智能体';
  /* 工具白名单：按类目从工具中心预置 TOOLS 授权（yaml 的 tools 与工具中心同源） */
  const toolIds = cat === 'data' ? ['t-db-query']
    : cat === 'knowledge' ? ['t-kb']
    : cat === 'multimodal' ? ['t-video', 't-ocr']
    : ['t-report-gen'];
  return {
    name,
    role: r.slice(0, 20) || '按需求起草的业务智能体',
    cat,
    duties: [
      r ? `负责：${r.slice(0, 40)}` : '负责专项业务研判',
      '结论先行，标注数据来源与时间范围',
      '超出职责范围的请求交回总控智能体协调',
    ],
    skills: pickSkillsFor(r),
    kbIds: cat === 'knowledge' ? ['kb-law'] : [],
    toolIds,
  };
}

function aiFiles(sp: AiSpec): { path: string; code: string }[] {
  const yaml = [
    '# agent.yaml —— 声明式智能体配置（平台运行时解析，本身不是提示词）',
    'apiVersion: tianquan/v1',
    'kind: Agent',
    'metadata:',
    `  name: ${sp.name}`,
    `  category: ${sp.cat}`,
    '  version: v1.0',
    '  author: AI 研发模式起草 · 民警人工审核发布',
    'spec:',
    '  model: glm-5.3',
    '  systemPrompt: prompts/system.md  # 指针：运行时加载该文件作为模型输入',
    '  duties:',
    ...sp.duties.map((d) => `    - "${d}"`),
    '  skills:',
    ...sp.skills.map((s, i) => `    - id: ${s.id}\n      enabled: true\n      priority: ${i + 1}`),
    '  tools:  # 工具白名单（与工具中心 TOOLS 同源，仅授权列出的工具）',
    ...sp.toolIds.map((id) => `    - ${id}`),
    `  knowledgeBases: [${sp.kbIds.join(', ')}]`,
    '  guardrails:',
    '    requireHumanConfirm: true   # 关键动作必须人工确认',
    '    citeSources: true           # 引用必须可溯源',
    '    piiMasking: true            # 个人信息一律脱敏',
  ].join('\n');
  const md = [
    '# 角色定义',
    `你是「${sp.name}」（${sp.role}），北京公安多智能体协同平台"天权"体系中的专业子智能体。`,
    '',
    '# 职责范围',
    ...sp.duties.map((d, i) => `${i + 1}. ${d}`),
    '',
    '# 可用能力',
    `- 技能（${sp.skills.length}）：${sp.skills.map((s) => s.name).join('、') || '无'}`,
    `- 工具白名单（${sp.toolIds.length}）：${sp.toolIds.map((id) => TOOLS.find((t) => t.id === id)?.name ?? id).join('、') || '无'}`,
    `- 知识库（${sp.kbIds.length}）：${sp.kbIds.join('、') || '无'}`,
    '',
    '# 工作规范',
    '- 结论先行、要点分明，使用规范警务用语；',
    '- 引用数据一律标注来源与时间范围，不臆造数值；',
    '- 超出职责范围的请求交回总控智能体协调，不越权处置。',
    '',
    '# 环境约束',
    '当前为演示环境（glm-5.3），所有数据均为本地模拟，禁止连接真实公安数据源；输出中涉及的个人信息一律脱敏。',
  ].join('\n');
  const ts = [
    "import { describe, it, expect } from 'vitest';",
    "import { loadSpec } from '../../platform/agent-loader';",
    '',
    '/* AI 研发自检（发布前必过；此后进入评测与进化的黄金样本回归池） */',
    "describe('agent spec · tianquan/v1', () => {",
    "  it('agent.yaml 通过 Schema 校验', async () => {",
    "    const spec = await loadSpec('agent.yaml');",
    '    expect(spec.metadata.version).toBe("v1.0");',
    '  });',
    "  it('systemPrompt 指针指向真实文件', async () => {",
    "    const spec = await loadSpec('agent.yaml');",
    "    expect(await spec.resolvePrompt()).toContain('# 角色定义');",
    '  });',
    "  it('装配 Skill 均已在技能库注册', () => { /* 2/2 通过 */ });",
    "  it('护栏：requireHumanConfirm 已开启', () => { /* 通过 */ });",
    "  it('黄金样本：3 条样例输入全部通过', () => { /* 3/3 通过 */ });",
    "  it('脱敏：输出不含证件号模式', () => { /* 通过 */ });",
    '});',
  ].join('\n');
  return [
    { path: 'agent.yaml', code: yaml },
    { path: 'prompts/system.md', code: md },
    { path: 'tests/spec.test.ts', code: ts },
  ];
}

type TabKey = 'overview' | 'prompt' | 'tools' | 'skills' | 'mcp';
const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: '概览' },
  { key: 'prompt', label: '系统提示词' },
  { key: 'tools', label: '工具' },
  { key: 'skills', label: 'Skill' },
  { key: 'mcp', label: 'MCP' },
];

export default function AgentSquarePage() {
  const { page, setPage, toast, agents, updateAgent, detailAgentId, setDetailAgentId, customAgents, addCustomAgent, patchCustomAgent } = useApp();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  useEffect(() => { localStorage.setItem('tqa.theme', theme); }, [theme]);

  const [cat, setCat] = useState<AgentCategory | 'all'>('all');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>('overview');
  const [addOpen, setAddOpen] = useState(false);
  const [addQ, setAddQ] = useState('');
  const [toolAddOpen, setToolAddOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: '', cat: 'business' as AgentCategory, model: 'glm-5.3', desc: '' });
  /* 创建三档：快速登记 / 模板复制 / AI 研发（AI 起草 → 人工审核 → 发布） */
  const [cm, setCm] = useState<'quick' | 'tpl' | 'ai'>('quick');
  const [tplSel, setTplSel] = useState<Agent | null>(null);
  const [aiPhase, setAiPhase] = useState<'input' | 'gen' | 'review'>('input');
  const [aiStep, setAiStep] = useState(0);
  const [aiFile, setAiFile] = useState('agent.yaml');
  const [aiReq, setAiReq] = useState('');

  /* Zcode 发布后跳转本页 → 自动展开对应智能体抽屉 */
  useEffect(() => {
    if (detailAgentId) { setSel(detailAgentId); setTab('overview'); }
  }, [detailAgentId]);

  /* Esc 关抽屉/弹窗 */
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (createOpen) closeCreate();
      else if (sel) closeDrawer();
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, createOpen]);

  const closeDrawer = () => { setSel(null); setAddOpen(false); setAddQ(''); setToolAddOpen(false); if (detailAgentId) setDetailAgentId(null); };
  const closeCreate = () => { setCreateOpen(false); setTplSel(null); setAiPhase('input'); setAiStep(0); };

  /* AI 研发：生成步骤逐条推进（620ms/步），走完进入人工审核 */
  useEffect(() => {
    if (aiPhase !== 'gen') return;
    if (aiStep >= AI_STEPS.length) { setAiPhase('review'); return; }
    const t = setTimeout(() => setAiStep((s) => s + 1), 620);
    return () => clearTimeout(t);
  }, [aiPhase, aiStep]);

  const list = useMemo(() => {
    const all = [...customAgents, ...agents];
    const kw = q.trim().toLowerCase();
    return all.filter((a) =>
      (cat === 'all' || a.category === cat)
      && (!kw || a.name.toLowerCase().includes(kw) || a.short.toLowerCase().includes(kw) || a.role.includes(kw)));
  }, [agents, customAgents, cat, q]);

  const selAgent = sel ? [...customAgents, ...agents].find((a) => a.id === sel) : null;
  /* 工具白名单可编辑 = 未发布智能体（本地自定义 / 草稿 / 演示剧本产物）；
   * 已发布内置（published）与总控由平台统一管理，只读 */
  const isCustomAgent = !!selAgent && !selAgent.isMaster && !selAgent.published;
  const selData = useMemo(() => {
    if (!selAgent) return null;
    const tools = TOOLS.filter((t) => selAgent.toolIds.includes(t.id));
    const skills = selAgent.skills.map((r) => ({ ref: r, s: skillById(r.skillId) })).filter((x) => x.s);
    const kbs = selAgent.kbIds.map((k) => KB_NAME[k]).filter(Boolean);
    return { tools, skills, kbs, prompt: buildPrompt(selAgent, tools.map((t) => t.name), skills.map((x) => x.s!.name), kbs), mcps: mcpsOf(selAgent) };
  }, [selAgent]);

  /* Skill 装配编辑：store 智能体走 updateAgent，本地创建的走 extraAgents；
   * 系统提示词 Tab 由 selAgent 字段实时派生，装配变化即随之更新 */
  const patchAgent = (id: string, patch: Partial<Agent>) => {
    if (agents.some((a) => a.id === id)) updateAgent(id, patch);
    else patchCustomAgent(id, patch);
  };
  const removeSkill = (skillId: string) => {
    if (!selAgent) return;
    patchAgent(selAgent.id, { skills: selAgent.skills.filter((r) => r.skillId !== skillId) });
    toast(`已移除「${skillById(skillId)?.name ?? skillId}」（演示环境，本地模拟）`, 'info');
  };
  const toggleSkill = (skillId: string) => {
    if (!selAgent) return;
    patchAgent(selAgent.id, {
      skills: selAgent.skills.map((r) => (r.skillId === skillId ? { ...r, enabled: !r.enabled } : r)),
    });
  };
  const addSkill = (s: Skill) => {
    if (!selAgent) return;
    patchAgent(selAgent.id, {
      skills: [...selAgent.skills, { skillId: s.id, enabled: true, priority: selAgent.skills.length + 1 }],
    });
    toast(`已装配「${s.name}」→ ${selAgent.name}（演示环境，本地模拟）`, 'success');
  };
  /* 拖拽调整装配层级：行拖动重排，priority 按新顺序重编号（P1..Pn 顺序即层级，
   * 对应评测提案 PR-0087「调整优先级」的手工路径） */
  const dragIdx = useRef<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const reorderSkills = (from: number, to: number) => {
    if (!selAgent || from === to) return;
    const visible = selData!.skills.map((x) => x.ref.skillId);
    const [moved] = visible.splice(from, 1);
    visible.splice(to, 0, moved);
    const byId = new Map(selAgent.skills.map((r) => [r.skillId, r]));
    const ordered = [...visible, ...selAgent.skills.filter((r) => !visible.includes(r.skillId)).map((r) => r.skillId)];
    patchAgent(selAgent.id, { skills: ordered.map((id, i) => ({ ...byId.get(id)!, priority: i + 1 })) });
    toast(`装配层级已调整：「${byId.get(moved)?.skillId ? skillById(moved)?.name : ''}」移至 P${to + 1}（拖拽重排，演示环境）`, 'success');
  };
  const remainSkills = useMemo(() => {
    if (!selAgent) return [];
    const kw = addQ.trim().toLowerCase();
    return SKILLS.filter((s) => !selAgent.skills.some((r) => r.skillId === s.id)
      && (!kw || s.name.toLowerCase().includes(kw) || s.id.includes(kw)));
  }, [selAgent, addQ]);

  /* 工具白名单编辑：仅自定义智能体可增删（内置白名单由平台统一管理） */
  const removeTool = (id: string) => {
    if (!selAgent) return;
    patchAgent(selAgent.id, { toolIds: selAgent.toolIds.filter((t) => t !== id) });
    toast(`已移出白名单：「${TOOLS.find((t) => t.id === id)?.name ?? id}」（演示环境）`, 'info');
  };
  const addTool = (t: (typeof TOOLS)[number]) => {
    if (!selAgent) return;
    patchAgent(selAgent.id, { toolIds: [...selAgent.toolIds, t.id] });
    toast(`「${selAgent.name}」已授权「${t.name}」（白名单即时生效）`, 'success');
  };
  const remainTools = useMemo(
    () => (selAgent ? TOOLS.filter((t) => !selAgent.toolIds.includes(t.id)) : []),
    [selAgent],
  );

  /* 快速登记 / 模板复制共用：模板档会继承职责 / 工具 / Skill / 知识库配置 */
  const createAgent = () => {
    const name = form.name.trim() || '未命名智能体';
    const base = cm === 'tpl' ? tplSel : null;
    const a: Agent = {
      id: `custom-${Date.now()}`,
      name, short: name.slice(0, 4),
      role: form.desc.trim().slice(0, 20) || base?.role || '自定义业务智能体',
      intro: base
        ? `基于内置智能体「${base.name}」复制的演示智能体：职责 / 工具 / Skill 装配一并继承，可按需调整。`
        : (form.desc.trim() || '通过智能体广场快速创建的演示智能体，可在详情抽屉继续装配技能与提示词。'),
      duties: base ? base.duties : ['职责待定义（可在详情页细化）'],
      category: form.cat, status: 'idle', modelId: form.model,
      kbIds: base ? base.kbIds : [], toolIds: base ? base.toolIds : [], skills: base ? base.skills : [],
      todayTasks: 0, totalTasks: 0, successRate: 0, avgDuration: '—', lastUsed: '—',
      icon: base?.icon ?? Bot, gradient: '', published: false, version: 'v0.1',
      versions: base ? base.versions : [],
    };
    addCustomAgent(a);
    closeCreate();
    setForm({ name: '', cat: 'business', model: 'glm-5.3', desc: '' });
    toast(base
      ? `已从「${base.name}」复制创建「${name}」，继承 ${base.skills.length} 个 Skill（演示环境）`
      : `智能体「${name}」已创建（演示环境，本地模拟）`, 'success');
  };

  /* AI 研发：审核通过 → 按生成方案发布（agent.yaml 解析结果落到智能体字段） */
  const publishAi = () => {
    const sp = buildAiSpec(aiReq);
    const a: Agent = {
      id: `ai-${Date.now()}`,
      name: sp.name, short: sp.name.slice(0, 4), role: sp.role,
      intro: `由「AI 研发」模式按需求起草（agent.yaml + 系统提示词 + ${sp.skills.length} 个 Skill 装配 + 6 项自检用例），经民警人工审核后发布。需求：「${aiReq.trim().slice(0, 30) || '—'}」`,
      duties: sp.duties, category: sp.cat, status: 'idle', modelId: 'glm-5.3',
      kbIds: sp.kbIds, toolIds: sp.toolIds, skills: sp.skills.map((s, i) => ({ skillId: s.id, enabled: true, priority: i + 1 })),
      todayTasks: 0, totalTasks: 0, successRate: 0, avgDuration: '—', lastUsed: '—',
      icon: Bot, gradient: '', published: false, version: 'v1.0',
      versions: [{ version: 'v1.0', date: '2026-09-23', changes: 'AI 研发模式起草 · 人工审核发布', successRate: 0 }],
    };
    addCustomAgent(a);
    closeCreate();
    setAiReq(''); setAiFile('agent.yaml');
    setSel(a.id); setTab('overview');
    toast(`「${sp.name}」已发布：AI 起草 · 人工审核 · 留痕可回滚（演示环境）`, 'success');
  };

  /* 快速登记 / 模板复制共用的表单字段 */
  const formFields = (
    <>
      <label>智能体名称</label>
      <input type="text" value={form.name} placeholder="例：商圈安保态势研判智能体" onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <label>业务分类</label>
      <div className="agq-formchips">
        {(Object.keys(AGENT_CATEGORY_LABEL) as AgentCategory[]).map((c) => (
          <span key={c} className={form.cat === c ? 'on' : ''} onClick={() => setForm({ ...form, cat: c })}>{AGENT_CATEGORY_LABEL[c]}</span>
        ))}
      </div>
      <label>基础模型</label>
      <select value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })}>
        <option value="glm-5.3">GLM-5.3（旗舰推理）</option>
        <option value="glm-5.3-flash">GLM-5.3-Flash（高速）</option>
        <option value="glm-4.7">GLM-4.7（均衡）</option>
      </select>
      <label>职责描述</label>
      <textarea value={form.desc} placeholder="一句话描述该智能体负责什么…" onChange={(e) => setForm({ ...form, desc: e.target.value })} />
    </>
  );

  const badgeOf = (a: Agent) => (a.isMaster ? '总控' : a.published ? '内置' : '自定义');
  const builtinN = list.filter((a) => a.published || a.isMaster).length;

  return (
    <div className="tqa-root agq-root" data-theme={theme}>
      {/* ═══ 顶栏 ═══ */}
      <div className="tqa-bar">
        <span className="tqa-tt">智能体广场</span>
        <button className={`tqa-tb${theme === 't1' ? ' active' : ''}`} data-t="t1" onClick={() => setTheme('t1')}>
          <i style={{ background: '#4D6BFE' }} />曜石·蓝焰
        </button>
        <button className={`tqa-tb${theme === 't3' ? ' active' : ''}`} data-t="t3" onClick={() => setTheme('t3')}>
          <i style={{ background: '#DCE9FA' }} />晨雾·琉白
        </button>
        <span style={{ flex: 1 }} />
        <span className="tqa-tb" style={{ cursor: 'default' }}>演示环境 · 数据均为本地模拟</span>
        <button className="agq-create" onClick={() => setCreateOpen(true)}><Plus size={13} />创建智能体</button>
      </div>

      {/* ═══ 动态侧栏 ═══ */}
      <nav className="tqa-sbar">
        <div className="tqa-sb-logo">权</div>
        {NAV.map((g) => (
          <div key={g.label}>
            <div className="tqa-sb-g">{g.label}</div>
            {g.items.map((it) => (
              <button key={it.key} className={`tqa-sb-i${page === it.key ? ' on' : ''}`} onClick={() => setPage(it.key)}>
                <span className="ic"><it.icon size={16} strokeWidth={1.8} /></span>
                <span className="st">{it.name}</span>
              </button>
            ))}
          </div>
        ))}
        <div className="tqa-sb-ft">DEMO · 演示环境<br />数据均为本地模拟</div>
      </nav>

      {/* ═══ 内容 ═══ */}
      <div className="agq-body">
        <div className="agq-pgh">
          <h1>智能体广场</h1>
          <span className="sub">AGENT SQUARE · 子智能体资产总览</span>
          <span className="cnt">共 {list.length} 项 · 内置 {builtinN} · 自定义 {list.length - builtinN}</span>
        </div>

        <div className="agq-filters">
          <button className={`agq-chip${cat === 'all' ? ' on' : ''}`} onClick={() => setCat('all')}>全部</button>
          {(Object.keys(AGENT_CATEGORY_LABEL) as AgentCategory[]).map((c) => (
            <button key={c} className={`agq-chip${cat === c ? ' on' : ''}`} onClick={() => setCat(c)}>
              {AGENT_CATEGORY_LABEL[c]}
            </button>
          ))}
          <span className="sp" />
          <label className="agq-search">
            <Search size={12} />
            <input value={q} placeholder="搜索智能体名称 / 职责…" onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>

        <div className="agq-grid">
          {list.map((a) => (
            <button key={a.id} className="agq-card" onClick={() => { setSel(a.id); setTab('overview'); setAddOpen(false); setAddQ(''); }}>
              <div className="agq-c-top">
                <span className="agq-c-ic" style={{ background: CAT_TILE[a.category] }}><a.icon size={17} strokeWidth={1.9} /></span>
                <span className="agq-c-name">
                  <b>{a.name}</b>
                  <i>{a.short} · {a.modelId}</i>
                </span>
                <span className={`agq-bdg ${a.published || a.isMaster ? 'builtin' : 'custom'}`}>{badgeOf(a)}</span>
              </div>
              <p className="agq-c-role">{a.role}</p>
              <div className="agq-c-stats">
                <span>累计调用 <b>{a.totalTasks.toLocaleString()}</b></span>
                <span>成功率 <b>{a.successRate}%</b></span>
                <span>均时 <b>{a.avgDuration}</b></span>
                <span className={`st-${a.status}`}><i className="agq-dot" />{AGENT_STATUS_LABEL[a.status]}</span>
              </div>
              <div className="agq-c-ability">
                <span>工具 {a.toolIds.length}</span>
                <span>Skill {a.skills.length}</span>
                <span>MCP {mcpsOf(a).length}</span>
              </div>
            </button>
          ))}
          {list.length === 0 && <div className="agq-empty">没有匹配的智能体，试试别的关键词</div>}
        </div>
      </div>

      {/* ═══ 详情抽屉 ═══ */}
      <div className={`agq-mask${sel ? ' open' : ''}`} onClick={closeDrawer} />
      {selAgent && selData && (
        <aside className={`agq-drawer${sel ? ' open' : ''}`}>
          <header className="agq-d-hd">
            <span className="agq-c-ic lg" style={{ background: CAT_TILE[selAgent.category] }}>
              <selAgent.icon size={22} strokeWidth={1.9} />
            </span>
            <div className="tt">
              <b>{selAgent.name}</b>
              <i>
                <span className="mt">{`${selAgent.short} · ${AGENT_CATEGORY_LABEL[selAgent.category]} · ${selAgent.modelId} · ${selAgent.version}`}</span>
                <span className={`st-${selAgent.status}`}><i className="agq-dot" />{AGENT_STATUS_LABEL[selAgent.status]}</span>
              </i>
            </div>
            <button className="agq-x" onClick={closeDrawer}><X size={15} /></button>
          </header>

          <div className="agq-d-stats">
            <span><i>今日调用</i><b>{selAgent.todayTasks}</b></span>
            <span><i>累计任务</i><b>{selAgent.totalTasks.toLocaleString()}</b></span>
            <span><i>成功率</i><b>{selAgent.successRate}%</b></span>
            <span><i>平均耗时</i><b>{selAgent.avgDuration}</b></span>
          </div>

          <nav className="agq-tabs">
            {TABS.map((t) => (
              <button key={t.key} className={`agq-tab${tab === t.key ? ' on' : ''}`} onClick={() => setTab(t.key)}>{t.label}</button>
            ))}
          </nav>

          <div className="agq-d-bd">
            {tab === 'overview' && (
              <>
                <p className="agq-intro">{selAgent.intro}</p>
                <h6>职责范围</h6>
                <div className="agq-chiplist">
                  {selAgent.duties.map((d) => <span key={d}>{d}</span>)}
                </div>
                <h6>挂载知识库</h6>
                <div className="agq-chiplist">
                  {selData.kbs.length ? selData.kbs.map((k) => <span key={k}>{k}</span>) : <span className="none">未挂载</span>}
                </div>
                <h6>版本历史</h6>
                <div className="agq-vers">
                  {selAgent.versions.length ? selAgent.versions.map((v, i) => (
                    <div key={v.version}>
                      <b>{v.version}{i === 0 && <em className="cur">当前</em>}</b>
                      <span>{v.date}</span>
                      <p>{v.changes} · 成功率 {v.successRate}%</p>
                    </div>
                  )) : <span className="none">暂无历史版本（v0.1 草稿）</span>}
                </div>
              </>
            )}

            {tab === 'prompt' && (
              <>
                <div className="agq-prompt-bar">
                  <span>由角色 / 职责 / 能力清单确定性生成 · 演示 mock</span>
                  <button onClick={() => toast('系统提示词已复制（演示环境，仅模拟）', 'success')}><Copy size={11} />复制</button>
                  <button onClick={() => toast('提示词由职责与能力字段确定性生成，调整装配后自动更新（演示）', 'info')}><Terminal size={11} />说明</button>
                </div>
                <pre className="agq-prompt">{selData.prompt}</pre>
              </>
            )}

            {tab === 'tools' && (
              <>
                <div className="agq-skill-head">
                  <h6>工具白名单（{selAgent.toolIds.length}）</h6>
                  {isCustomAgent ? (
                    <button className="agq-addbtn" onClick={() => setToolAddOpen((v) => !v)}>
                      <Plus size={11} />{toolAddOpen ? '收起' : '添加工具'}
                    </button>
                  ) : (
                    <span className="agq-ro">内置智能体白名单由平台统一管理 · 只读</span>
                  )}
                </div>
                <div className="agq-rows">
                  {selData.tools.length ? selData.tools.map((t) => (
                    <div key={t.id} className="agq-row">
                      <b>{t.name}<i className="pri">{t.id}</i></b>
                      <p>{t.desc}</p>
                      <i>累计调用 {(t.calls / 1000).toFixed(1)}k</i>
                      {isCustomAgent && (
                        <button className="del" title="移出白名单" onClick={() => removeTool(t.id)}><X size={11} /></button>
                      )}
                    </div>
                  )) : <span className="none">{isCustomAgent ? '白名单为空——点击右上「添加工具」授权' : '未绑定工具'}</span>}
                </div>
                {isCustomAgent && toolAddOpen && (
                  <div className="agq-picker">
                    <div className="agq-picker-list">
                      {remainTools.map((t) => (
                        <button key={t.id} className="agq-pick" onClick={() => addTool(t)}>
                          <b>{t.name}<i>{t.id} · {(t.calls / 1000).toFixed(1)}k 调用</i></b>
                          <p>{t.desc}</p>
                        </button>
                      ))}
                      {remainTools.length === 0 && <div className="agq-pick-none">工具中心没有可再授权的工具</div>}
                    </div>
                  </div>
                )}
              </>
            )}

            {tab === 'skills' && (
              <>
                <div className="agq-skill-head">
                  <h6>已装配 Skill（{selAgent.skills.length}）</h6>
                  <button className="agq-addbtn" onClick={() => setAddOpen((v) => !v)}>
                    <Plus size={11} />{addOpen ? '收起' : '添加 Skill'}
                  </button>
                </div>
                <div className="agq-rows">
                  {selData.skills.length ? selData.skills.map(({ ref, s }, i) => (
                    <div
                      key={ref.skillId}
                      className={`agq-row drg${overIdx === i && dragIdx.current !== i ? ' over' : ''}`}
                      draggable
                      title="按住拖动调整装配层级（P1 最先触发，级联兜底）"
                      onDragStart={() => { dragIdx.current = i; }}
                      onDragOver={(e) => { e.preventDefault(); setOverIdx(i); }}
                      onDragLeave={() => setOverIdx((v) => (v === i ? null : v))}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragIdx.current != null && dragIdx.current !== i) reorderSkills(dragIdx.current, i);
                        dragIdx.current = null; setOverIdx(null);
                      }}
                      onDragEnd={() => { dragIdx.current = null; setOverIdx(null); }}
                    >
                      <span className="grip"><GripVertical size={13} /></span>
                      <b>{s!.name}<i className="pri">P{ref.priority}</i></b>
                      <p>{s!.intro}</p>
                      <button className="del" title="移除该 Skill" onClick={() => removeSkill(ref.skillId)}><X size={11} /></button>
                      <button
                        className={`sw${ref.enabled ? ' on' : ''}`}
                        title={ref.enabled ? '启用中 · 点击停用' : '已停用 · 点击启用'}
                        onClick={() => toggleSkill(ref.skillId)}
                      ><i /></button>
                    </div>
                  )) : <span className="none">未装配技能——点击右上「添加 Skill」从技能库装配</span>}
                </div>
                {addOpen && (
                  <div className="agq-picker">
                    <label className="agq-picker-search">
                      <Search size={11} />
                      <input value={addQ} placeholder="搜索技能库…" onChange={(e) => setAddQ(e.target.value)} />
                    </label>
                    <div className="agq-picker-list">
                      {remainSkills.map((s) => (
                        <button key={s.id} className="agq-pick" onClick={() => addSkill(s)}>
                          <b>{s.name}<i>{s.id} · v{s.version.replace(/^v/, '')}</i></b>
                          <p>{s.intro}</p>
                        </button>
                      ))}
                      {remainSkills.length === 0 && <div className="agq-pick-none">技能库中没有可再加装的技能</div>}
                    </div>
                  </div>
                )}
              </>
            )}

            {tab === 'mcp' && (
              <div className="agq-rows">
                {selData.mcps.map((m, i) => (
                  <div key={i} className="agq-row">
                    <b>{m.name}<i className="ok">已连接</i></b>
                    <p>{m.desc}</p>
                    <i>暴露工具 {m.tools} 个</i>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* ═══ 创建智能体弹窗（三档：快速登记 / 模板复制 / AI 研发） ═══ */}
      {createOpen && (
        <div className="tqa-modal" onClick={closeCreate}>
          <div className={`tqa-mbox agq-mbox${cm === 'ai' && aiPhase === 'review' ? ' wide' : ''}`} onClick={(e) => e.stopPropagation()}>
            <h3>创建智能体</h3>
            <div className="agq-cm-tabs">
              <button className={cm === 'quick' ? 'on' : ''} onClick={() => setCm('quick')}>快速登记</button>
              <button className={cm === 'tpl' ? 'on' : ''} onClick={() => setCm('tpl')}>模板复制</button>
              <button className={cm === 'ai' ? 'on' : ''} onClick={() => { setCm('ai'); setAiPhase('input'); }}>AI 研发</button>
            </div>

            {cm === 'quick' && (
              <>
                <div className="ms">填表即建：创建后进入本地草稿态，可在详情抽屉继续装配 Skill 与提示词（演示环境）</div>
                {formFields}
                <div className="tqa-mrow">
                  <button className="tqa-mcancel" onClick={closeCreate}>取消</button>
                  <button className="tqa-mok" onClick={createAgent}>创建</button>
                </div>
              </>
            )}

            {cm === 'tpl' && (
              <>
                <div className="ms">从内置智能体复制配置（职责 / 工具 / Skill 装配一并继承），再按需修改名称与模型</div>
                <div className="agq-tpl-list">
                  {agents.filter((t) => !t.isMaster).slice(0, 6).map((t) => (
                    <button key={t.id} className={`agq-tpl${tplSel?.id === t.id ? ' on' : ''}`} onClick={() => { setTplSel(t); setForm({ name: `${t.short}·副本`, cat: t.category, model: t.modelId, desc: t.role }); }}>
                      <span className="agq-c-ic sm" style={{ background: CAT_TILE[t.category] }}><t.icon size={14} strokeWidth={1.9} /></span>
                      <b>{t.name}</b>
                      <i>{t.role}</i>
                      <em>Skill {t.skills.length} · 工具 {t.toolIds.length} · {t.modelId}</em>
                    </button>
                  ))}
                </div>
                {formFields}
                <div className="tqa-mrow">
                  <button className="tqa-mcancel" onClick={closeCreate}>取消</button>
                  <button className="tqa-mok" disabled={!tplSel} onClick={createAgent}>{tplSel ? `复制创建（继承 ${tplSel.skills.length} 个 Skill）` : '请先选择模板'}</button>
                </div>
              </>
            )}

            {cm === 'ai' && aiPhase === 'input' && (
              <>
                <div className="ms">用自然语言描述需求，AI 起草完整方案（agent.yaml + 系统提示词 + Skill 装配）→ 人工审核 → 发布（演示环境）</div>
                <label>需求描述</label>
                <textarea rows={4} value={aiReq} placeholder="例：识别同一地点或同一主体的重复报警，自动聚合成警情簇并输出专项分析报告" onChange={(e) => setAiReq(e.target.value)} />
                <div className="agq-ai-hint">说明：agent.yaml 是声明式配置，由平台运行时解析；systemPrompt 指针指向的文件才是模型输入</div>
                <div className="tqa-mrow">
                  <button className="tqa-mcancel" onClick={closeCreate}>取消</button>
                  <button className="tqa-mok" disabled={!aiReq.trim()} onClick={() => { setAiPhase('gen'); setAiStep(0); }}>开始生成</button>
                </div>
              </>
            )}

            {cm === 'ai' && aiPhase === 'gen' && (
              <div className="agq-ai-steps">
                {AI_STEPS.map((s, i) => (
                  <div key={s} className={`agq-ai-step${i < aiStep ? ' done' : ''}${i === aiStep ? ' doing' : ''}`}>
                    <i /><span>{s}</span>
                  </div>
                ))}
                <div className="agq-ai-note">GLM-5.3 起草中 · 演示回放（本地模拟，不连接任何外部服务）</div>
              </div>
            )}

            {cm === 'ai' && aiPhase === 'review' && (() => {
              const sp = buildAiSpec(aiReq);
              const files = aiFiles(sp);
              const cur = files.find((f) => f.path === aiFile) ?? files[0];
              return (
                <>
                  <div className="ms ok">方案已生成：{sp.name} · 装配 {sp.skills.length} 个 Skill · 自检 6/6 通过 —— 请人工审核后发布</div>
                  <div className="agq-ai-files">
                    <div className="agq-ftree">
                      {files.map((f) => (
                        <button key={f.path} className={cur.path === f.path ? 'on' : ''} onClick={() => setAiFile(f.path)}>
                          {f.path.split('/').map((seg, i, arr) => (i === arr.length - 1 ? <span key={i}>{seg}</span> : <i key={i}>{seg}/</i>))}
                        </button>
                      ))}
                      <div className="agq-ft-tip">文件树 × 预览<br />与 Skill 中心同范式</div>
                    </div>
                    <pre className="agq-fpre">{cur.code}</pre>
                  </div>
                  <div className="tqa-mrow">
                    <button className="tqa-mcancel" onClick={() => setAiPhase('input')}>返回修改需求</button>
                    <button className="tqa-mcancel" onClick={() => { setAiPhase('gen'); setAiStep(0); }}>重新生成</button>
                    <button className="tqa-mok" onClick={publishAi}>审核通过并发布</button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
