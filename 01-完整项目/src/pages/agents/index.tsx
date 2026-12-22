import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard, AudioWaveform, Bot, Workflow, GitMerge, Layers,
  Code2, Library, FlaskConical, Cpu, Settings, Plus, X, Copy, Terminal, Search,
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
    ],
  },
  {
    label: '研发与知识',
    items: [
      { key: 'zcode', name: 'Zcode 智能研发', icon: Code2 },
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

type TabKey = 'overview' | 'prompt' | 'tools' | 'skills' | 'mcp';
const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: '概览' },
  { key: 'prompt', label: '系统提示词' },
  { key: 'tools', label: '工具' },
  { key: 'skills', label: 'Skill' },
  { key: 'mcp', label: 'MCP' },
];

export default function AgentSquarePage() {
  const { page, setPage, toast, agents, updateAgent, detailAgentId, setDetailAgentId } = useApp();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  useEffect(() => { localStorage.setItem('tqa.theme', theme); }, [theme]);

  const [cat, setCat] = useState<AgentCategory | 'all'>('all');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>('overview');
  const [addOpen, setAddOpen] = useState(false);
  const [addQ, setAddQ] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [extraAgents, setExtraAgents] = useState<Agent[]>([]);
  const [form, setForm] = useState({ name: '', cat: 'business' as AgentCategory, model: 'glm-5.3', desc: '' });

  /* Zcode 发布后跳转本页 → 自动展开对应智能体抽屉 */
  useEffect(() => {
    if (detailAgentId) { setSel(detailAgentId); setTab('overview'); }
  }, [detailAgentId]);

  /* Esc 关抽屉/弹窗 */
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (createOpen) setCreateOpen(false);
      else if (sel) closeDrawer();
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, createOpen]);

  const closeDrawer = () => { setSel(null); setAddOpen(false); setAddQ(''); if (detailAgentId) setDetailAgentId(null); };

  const list = useMemo(() => {
    const all = [...extraAgents, ...agents];
    const kw = q.trim().toLowerCase();
    return all.filter((a) =>
      (cat === 'all' || a.category === cat)
      && (!kw || a.name.toLowerCase().includes(kw) || a.short.toLowerCase().includes(kw) || a.role.includes(kw)));
  }, [agents, extraAgents, cat, q]);

  const selAgent = sel ? [...extraAgents, ...agents].find((a) => a.id === sel) : null;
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
    else setExtraAgents((xs) => xs.map((a) => (a.id === id ? { ...a, ...patch } : a)));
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
  const remainSkills = useMemo(() => {
    if (!selAgent) return [];
    const kw = addQ.trim().toLowerCase();
    return SKILLS.filter((s) => !selAgent.skills.some((r) => r.skillId === s.id)
      && (!kw || s.name.toLowerCase().includes(kw) || s.id.includes(kw)));
  }, [selAgent, addQ]);

  const createAgent = () => {
    const name = form.name.trim() || '未命名智能体';
    const a: Agent = {
      id: `custom-${Date.now()}`,
      name, short: name.slice(0, 4), role: form.desc.trim().slice(0, 20) || '自定义业务智能体',
      intro: form.desc.trim() || '通过智能体广场快速创建的演示智能体，可使用 Zcode 进一步编排技能与提示词。',
      duties: ['职责待定义（可在 Zcode 中细化）'],
      category: form.cat, status: 'idle', modelId: form.model, kbIds: [], toolIds: [], skills: [],
      todayTasks: 0, totalTasks: 0, successRate: 0, avgDuration: '—', lastUsed: '—',
      icon: Bot, gradient: '', published: false, version: 'v0.1', versions: [],
    };
    setExtraAgents((xs) => [a, ...xs]);
    setCreateOpen(false);
    setForm({ name: '', cat: 'business', model: 'glm-5.3', desc: '' });
    toast(`智能体「${name}」已创建（演示环境，本地模拟）`, 'success');
  };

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
                  <button onClick={() => toast('将在 Zcode 智能研发中打开提示词编辑器（演示）', 'info')}><Terminal size={11} />Zcode 编辑</button>
                </div>
                <pre className="agq-prompt">{selData.prompt}</pre>
              </>
            )}

            {tab === 'tools' && (
              <div className="agq-rows">
                {selData.tools.length ? selData.tools.map((t) => (
                  <div key={t.id} className="agq-row">
                    <b>{t.name}</b>
                    <p>{t.desc}</p>
                    <i>累计调用 {(t.calls / 1000).toFixed(1)}k</i>
                  </div>
                )) : <span className="none">未绑定工具</span>}
              </div>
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
                  {selData.skills.length ? selData.skills.map(({ ref, s }) => (
                    <div key={ref.skillId} className="agq-row">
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

      {/* ═══ 创建智能体弹窗 ═══ */}
      {createOpen && (
        <div className="tqa-modal" onClick={() => setCreateOpen(false)}>
          <div className="tqa-mbox agq-mbox" onClick={(e) => e.stopPropagation()}>
            <h3>创建智能体</h3>
            <div className="ms">创建后进入本地草稿态，可再用 Zcode 编排技能与提示词（演示环境）</div>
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
            <div className="tqa-mrow">
              <button className="tqa-mcancel" onClick={() => setCreateOpen(false)}>取消</button>
              <button className="tqa-mok" onClick={createAgent}>创建</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
