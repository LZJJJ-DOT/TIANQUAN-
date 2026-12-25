import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard, AudioWaveform, Bot, Workflow, GitMerge, Layers,
  Code2, Library, FlaskConical, Cpu, Settings, Plus, X, Upload, Search,
  FileCode2, FileText, FileJson, Folder, FolderOpen, ChevronRight, Save, Package,
} from 'lucide-react';
import type { PageKey, Skill, SkillCategory, Agent } from '../../types';
import { SKILL_CATEGORY_LABEL } from '../../types';
import { useApp } from '../../store/AppContext';
import { SKILLS } from '../../data/skills';
import { TOOLS } from '../../data/tools';
import { AGENTS_BASE } from '../../data/agents';
import '../tianquan/tianquan.css';
import './skills.css';

/* ═══ Skill 中心（沉浸式 · theme-lab 双主题）═══
 * 卡片网格（同智能体广场交互范式）+ 详情抽屉内「技能包文件树 × 文件预览」双栏；
 * 上传 Skill 以文件包形态入库（演示环境为确定性生成的 mock 包）。
 * 内容沿用 SKILLS（112 项）；授权智能体从 AGENTS_BASE 反查真实引用关系。 */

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

const CAT_TILE: Record<SkillCategory, string> = {
  data: 'linear-gradient(135deg,#0891B2,#22D3EE)',
  document: 'linear-gradient(135deg,#D97706,#FBBF24)',
  video: 'linear-gradient(135deg,#DC2626,#F87171)',
  knowledge: 'linear-gradient(135deg,#6366F1,#A5B4FC)',
  dev: 'linear-gradient(135deg,#7C3AED,#A78BFA)',
  report: 'linear-gradient(135deg,#0D9488,#2DD4BF)',
  collab: 'linear-gradient(135deg,#3D5AFE,#7B9CFF)',
};

/* ── 技能包文件树：按 skill 字段确定性生成（演示 mock） ── */
export interface PkgNode {
  name: string;
  path: string;
  kind: 'dir' | 'file';
  icon?: typeof FileCode2;
  body?: string;
  children?: PkgNode[];
}

const fileIcon = (name: string) =>
  name.endsWith('.md') ? FileText : name.endsWith('.json') ? FileJson : FileCode2;

function buildPackage(s: Skill): PkgNode {
  const tools = TOOLS.filter((t) => s.toolIds.includes(t.id)).map((t) => t.name);
  const steps = s.workflow.length ? s.workflow : ['解析输入', '执行主流程', '结构化输出'];
  const node = (name: string, path: string, kind: 'dir' | 'file', body?: string, children?: PkgNode[]): PkgNode =>
    ({ name, path, kind, ...(kind === 'file' ? { icon: fileIcon(name), body } : { children }) });

  const skillMd = [
    '---',
    `name: ${s.id}`,
    `description: ${s.intro}`,
    `version: ${s.version}`,
    `category: ${SKILL_CATEGORY_LABEL[s.category]}`,
    '---',
    '',
    `# ${s.name}`,
    '',
    s.intro,
    '',
    '## 输入 / 输出',
    `- 输入：${s.input}`,
    `- 输出：${s.output}`,
    '',
    '## 工作流',
    ...steps.map((w, i) => `${i + 1}. ${w}`),
    '',
    '## 关联工具',
    ...(tools.length ? tools.map((t) => `- ${t}`) : ['- 无（纯推理 Skill）']),
    '',
    '## 使用边界',
    '- 仅在授权任务上下文中由主控智能体装配调用，不接受用户直接触发；',
    '- 输出须标注数据来源与时间范围，禁止臆造；',
    '- 演示环境：所有数据均为本地模拟，禁止连接真实公安数据源。',
  ].join('\n');

  const readme = [
    `# ${s.name} · 使用说明`,
    '',
    `由主控智能体在任务拆解后按优先级装配给对应子智能体。`,
    '',
    '## 调用方式',
    '```yaml',
    'skills:',
    `  - id: ${s.id}`,
    '    enabled: true',
    `    priority: P1   # ${s.version}`,
    '```',
    '',
    `## 最近更新`,
    `- ${s.updatedAt} · v${s.version.replace(/^v/, '')} · 累计调用 ${s.calls.toLocaleString()} 次 / 成功率 ${s.successRate}%`,
  ].join('\n');

  const runPy = [
    '# -*- coding: utf-8 -*-',
    `"""${s.name} · 主流程（演示 mock，不连接真实数据源）"""`,
    ...(tools.length ? [`from tools import ${tools.map((t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '_')).join(', ')}`] : []),
    '',
    'def main(ctx):',
    `    """输入：${s.input}"""`,
    ...steps.map((w, i) => {
      const fn = `step_${i + 1}`;
      const name = w.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      return [
        `    # ${w}`,
        `    ${fn} = ctx.compile("${name}")`,
        `    result_${i + 1} = ctx.run(${fn}, guard="演示数据")`,
      ].join('\n');
    }),
    `    return ctx.structure(result_${steps.length}, schema="${s.id}")`,
    `    """输出：${s.output}"""`,
  ].join('\n');

  const utilsPy = [
    '# -*- coding: utf-8 -*-',
    '"""公共工具：脱敏 / 校验 / 来源标注"""',
    '',
    'def desensitize(text):',
    '    """个人信息一律脱敏后输出（合规红线）"""',
    '    return mask(text, keep={"姓": 1, "身份证": "前3后4"})',
    '',
    'def cite(source, span):',
    '    """结论必须携带来源与时间范围"""',
    '    return f"[{source} · {span}]"',
  ].join('\n');

  const cfg = JSON.stringify(
    { skill: s.id, name: s.name, version: s.version, category: s.category, tools: s.toolIds, timeout_s: 60, env: 'demo' },
    null, 2,
  );

  const spec = [
    `# ${s.name} · 规范要点`,
    '',
    `1. 装配优先级由主控智能体依据任务类型决定；`,
    `2. 每步执行写入调用留痕（模型与工具页可查）；`,
    `3. 失败重试上限 2 次，超限交回主控降级处理。`,
  ].join('\n');

  return {
    name: s.id, path: s.id, kind: 'dir',
    children: [
      node('SKILL.md', `${s.id}/SKILL.md`, 'file', skillMd),
      node('README.md', `${s.id}/README.md`, 'file', readme),
      node('scripts', `${s.id}/scripts`, 'dir', undefined, [
        node('run.py', `${s.id}/scripts/run.py`, 'file', runPy),
        node('utils.py', `${s.id}/scripts/utils.py`, 'file', utilsPy),
      ]),
      node('references', `${s.id}/references`, 'dir', undefined, [
        node('spec.md', `${s.id}/references/spec.md`, 'file', spec),
      ]),
      node('config.json', `${s.id}/config.json`, 'file', cfg),
    ],
  };
}

function countFiles(n: PkgNode): number {
  return n.kind === 'file' ? 1 : (n.children ?? []).reduce((a, c) => a + countFiles(c), 0);
}
function firstFile(n: PkgNode): PkgNode | null {
  if (n.kind === 'file') return n;
  for (const c of n.children ?? []) { const f = firstFile(c); if (f) return f; }
  return null;
}

/* 授权智能体：AGENTS_BASE 真实引用反查 */
const BOUND_AGENTS: Record<string, Agent[]> = {};
AGENTS_BASE.forEach((a) => a.skills?.forEach((r) => {
  (BOUND_AGENTS[r.skillId] ??= []).push(a);
}));

type TabKey = 'package' | 'usage';
const TABS: { key: TabKey; label: string }[] = [
  { key: 'package', label: '技能包' },
  { key: 'usage', label: '装配与调用' },
];

export default function SkillCenterPage() {
  const { page, setPage, toast } = useApp();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  useEffect(() => { localStorage.setItem('tqa.theme', theme); }, [theme]);

  const [cat, setCat] = useState<SkillCategory | 'all'>('all');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Skill | null>(null);
  const [tab, setTab] = useState<TabKey>('package');
  const [openFile, setOpenFile] = useState<string>('');
  const [openDirs, setOpenDirs] = useState<Record<string, boolean>>({});
  const [uploadOpen, setUploadOpen] = useState(false);
  const [extraSkills, setExtraSkills] = useState<Skill[]>([]);
  const [form, setForm] = useState({ name: '', cat: 'data' as SkillCategory, desc: '', pkg: '' });
  const [highlight, setHighlight] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  /* 深链定位：?skill=xxx 高亮目标卡；轨迹固化一次性桥（评测提案「查看 Skill」生成新卡） */
  useEffect(() => {
    let target = /[?&]skill=([\w-]+)/.exec(window.location.hash)?.[1] ?? '';
    let extra: Skill | null = null;
    try {
      const raw = localStorage.getItem('skills.new.v1');
      if (raw) {
        localStorage.removeItem('skills.new.v1'); // 一次性桥：消费即清，防重复入场
        const j = JSON.parse(raw) as { name: string; from: string };
        extra = {
          id: 'sk-repeat-sop', name: j.name, category: 'data',
          intro: `由优化提案 ${j.from} 将民警验证过的编排轨迹固化而成：先历史警情聚类、再风险评级，主控直接调用。`,
          input: '重复报警任务上下文', output: '研判结论 + 评级依据', toolIds: [], calls: 0, successRate: 0,
          version: 'v1.0', updatedAt: new Date().toLocaleDateString('zh-CN'),
          workflow: ['识别任务模式', '历史警情聚类', '风险评级', '输出研判结论'],
        };
        setExtraSkills((xs) => [extra!, ...xs]);
        target = extra.id;
      }
    } catch { /* ignore */ }
    if (!target) return;
    setHighlight(target);
    const found = extra ?? SKILLS.find((s) => s.id === target) ?? null;
    if (found) { setSel(found); setTab('package'); setOpenFile(''); setOpenDirs({}); }
    const t = window.setTimeout(() => setHighlight(''), 9000);
    const t2 = window.setTimeout(() => {
      document.querySelector('.sk-card.hl')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
    return () => { window.clearTimeout(t); window.clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Esc：先关上传弹窗，再关详情抽屉 */
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (uploadOpen) setUploadOpen(false);
      else if (sel) closeDrawer();
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploadOpen, sel]);

  const list = useMemo(() => {
    const all = [...extraSkills, ...SKILLS];
    const kw = q.trim().toLowerCase();
    return all.filter((s) => (cat === 'all' || s.category === cat)
      && (!kw || s.name.toLowerCase().includes(kw) || s.id.includes(kw) || s.intro.includes(kw)));
  }, [extraSkills, cat, q]);

  const pkg = useMemo(() => (sel ? buildPackage(sel) : null), [sel]);
  const curFile = useMemo(() => {
    if (!pkg) return null;
    const walk = (n: PkgNode): PkgNode | null => (n.path === openFile ? n : (n.children ?? []).map(walk).find(Boolean) ?? null);
    return walk(pkg) ?? firstFile(pkg);
  }, [pkg, openFile]);

  const closeDrawer = () => { setSel(null); setOpenFile(''); setOpenDirs({}); };

  const uploadSkill = () => {
    const name = form.name.trim() || (form.pkg ? form.pkg.replace(/\.(zip|tar\.gz|tgz)$/i, '') : '未命名技能包');
    const s: Skill = {
      id: `custom-${Date.now()}`, name, category: form.cat,
      intro: form.desc.trim() || '通过文件包上传的演示技能，装配后由主控智能体按需调度。',
      input: '任务上下文', output: '结构化结果（演示）', toolIds: [], calls: 0, successRate: 0,
      version: 'v0.1', updatedAt: new Date().toLocaleDateString('zh-CN'),
      workflow: ['解析包结构', '注册技能元数据', '等待主控装配'],
    };
    setExtraSkills((xs) => [s, ...xs]);
    setUploadOpen(false);
    setForm({ name: '', cat: 'data', desc: '', pkg: '' });
    toast(`技能包「${name}」已入库并完成校验（演示环境，本地模拟）`, 'success');
  };

  const TreeRow = ({ n, depth }: { n: PkgNode; depth: number }) => {
    if (n.kind === 'dir') {
      const open = openDirs[n.path] ?? depth === 0;
      return (
        <>
          <button
            className={`sk-tree-row dir${open ? ' open' : ''}`}
            style={{ paddingLeft: 8 + depth * 13 }}
            onClick={() => setOpenDirs((m) => ({ ...m, [n.path]: !open }))}
          >
            {open ? <FolderOpen size={12.5} /> : <Folder size={12.5} />}
            <span className="nm">{n.name}</span>
            <span className="ct">{countFiles(n)}</span>
            <ChevronRight size={10} className="chev" />
          </button>
          {open && (n.children ?? []).map((c) => <TreeRow key={c.path} n={c} depth={depth + 1} />)}
        </>
      );
    }
    const active = curFile?.path === n.path;
    const Icon = n.icon ?? FileCode2;
    return (
      <button
        className={`sk-tree-row file${active ? ' active' : ''}`}
        style={{ paddingLeft: 8 + depth * 13 }}
        onClick={() => setOpenFile(n.path)}
      >
        <Icon size={12} />
        <span className="nm">{n.name}</span>
      </button>
    );
  };

  return (
    <div className="tqa-root sk-root" data-theme={theme}>
      {/* ═══ 顶栏 ═══ */}
      <div className="tqa-bar">
        <span className="tqa-tt">Skill 中心</span>
        <button className={`tqa-tb${theme === 't1' ? ' active' : ''}`} data-t="t1" onClick={() => setTheme('t1')}>
          <i style={{ background: '#4D6BFE' }} />曜石·蓝焰
        </button>
        <button className={`tqa-tb${theme === 't3' ? ' active' : ''}`} data-t="t3" onClick={() => setTheme('t3')}>
          <i style={{ background: '#DCE9FA' }} />晨雾·琉白
        </button>
        <span style={{ flex: 1 }} />
        <span className="tqa-tb" style={{ cursor: 'default' }}>演示环境 · 数据均为本地模拟</span>
        <button className="sk-upload" onClick={() => setUploadOpen(true)}><Upload size={13} />上传技能包</button>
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
      <div className="sk-body">
        <div className="sk-pgh">
          <h1>Skill 中心</h1>
          <span className="sub">SKILL CENTER · 业务经验沉淀为可复用能力包</span>
          <span className="cnt">共 {list.length} 项</span>
        </div>

        <div className="sk-filters">
          <button className={`sk-chip${cat === 'all' ? ' on' : ''}`} onClick={() => setCat('all')}>全部</button>
          {(Object.keys(SKILL_CATEGORY_LABEL) as SkillCategory[]).map((c) => (
            <button key={c} className={`sk-chip${cat === c ? ' on' : ''}`} onClick={() => setCat(c)}>
              {SKILL_CATEGORY_LABEL[c]}
            </button>
          ))}
          <span className="sp" />
          <label className="sk-search">
            <Search size={12} />
            <input value={q} placeholder="搜索技能名称 / 说明…" onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>

        <div className="sk-grid">
          {list.map((s) => (
            <button key={s.id} className={`sk-card${s.id === highlight ? ' hl' : ''}`} onClick={() => { setSel(s); setTab('package'); setOpenFile(''); setOpenDirs({}); }}>
              <div className="sk-c-top">
                <span className="sk-c-ic" style={{ background: CAT_TILE[s.category] }}><Workflow size={16} strokeWidth={1.9} /></span>
                <span className="sk-c-name">
                  <b>{s.name}</b>
                  <i>{s.id} · {s.version}</i>
                </span>
                <span className={`sk-bdg ${s.version === 'v0.1' ? 'custom' : 'builtin'}`}>{s.version === 'v0.1' ? '自定义' : '内置'}</span>
              </div>
              <p className="sk-c-role">{s.intro}</p>
              <div className="sk-c-stats">
                <span>调用 <b>{s.calls.toLocaleString()}</b></span>
                <span>成功率 <b>{s.successRate}%</b></span>
                <span>装配 <b>{(BOUND_AGENTS[s.id] ?? []).length}</b></span>
              </div>
              <div className="sk-c-ability">
                <span>步骤 {s.workflow.length}</span>
                <span>工具 {s.toolIds.length}</span>
                <span>文件 {countFiles(buildPackage(s))}</span>
              </div>
            </button>
          ))}
          {list.length === 0 && <div className="sk-empty">没有匹配的技能，试试别的关键词</div>}
        </div>
      </div>

      {/* ═══ 详情抽屉（文件树 × 预览 双栏） ═══ */}
      <div className={`sk-mask${sel ? ' open' : ''}`} onClick={closeDrawer} />
      {sel && pkg && (
        <aside className={`sk-drawer${sel ? ' open' : ''}`}>
          <header className="sk-d-hd">
            <span className="sk-c-ic lg" style={{ background: CAT_TILE[sel.category] }}><Workflow size={22} strokeWidth={1.9} /></span>
            <div className="tt">
              <b>{sel.name}</b>
              <i>
                <span className="mt">{`${sel.id} · ${SKILL_CATEGORY_LABEL[sel.category]} · ${sel.version} · 更新 ${sel.updatedAt}`}</span>
              </i>
            </div>
            <button className="sk-x" onClick={closeDrawer}><X size={15} /></button>
          </header>

          <nav className="sk-tabs">
            {TABS.map((t) => (
              <button key={t.key} className={`sk-tab${tab === t.key ? ' on' : ''}`} onClick={() => setTab(t.key)}>{t.label}</button>
            ))}
          </nav>

          {tab === 'package' ? (
            <div className="sk-split">
              <div className="sk-tree">
                <div className="sk-tree-cap"><Package size={11} />技能包 · {countFiles(pkg)} 文件</div>
                <div className="sk-tree-bd">
                  <TreeRow n={pkg} depth={0} />
                </div>
              </div>
              <div className="sk-view">
                <div className="sk-view-bar">
                  <span className="crumb">{pkg.name} / {curFile?.path.replace(`${pkg.name}/`, '')}</span>
                  <button onClick={() => toast(`已保存 ${curFile?.name}（演示环境，仅模拟）`, 'success')}><Save size={11} />保存</button>
                </div>
                <pre className="sk-code">{curFile?.body}</pre>
              </div>
            </div>
          ) : (
            <div className="sk-d-bd">
              <h6>装配智能体（{BOUND_AGENTS[sel.id]?.length ?? 0}）</h6>
              <div className="sk-chiplist">
                {(BOUND_AGENTS[sel.id] ?? []).length
                  ? BOUND_AGENTS[sel.id].map((a) => <span key={a.id}>{a.name}</span>)
                  : <span className="none">暂无智能体装配（可由主控在任务中临时挂载）</span>}
              </div>
              <h6>关联工具（{sel.toolIds.length}）</h6>
              <div className="sk-rows">
                {TOOLS.filter((t) => sel.toolIds.includes(t.id)).map((t) => (
                  <div key={t.id} className="sk-row">
                    <b>{t.name}<i className="ok">已连接</i></b>
                    <p>{t.desc}</p>
                    <i>累计调用 {(t.calls / 1000).toFixed(1)}k</i>
                  </div>
                ))}
                {sel.toolIds.length === 0 && <span className="none">纯推理 Skill，不依赖工具</span>}
              </div>
              <h6>工作流（{sel.workflow.length} 步）</h6>
              <div className="sk-flow">
                {sel.workflow.map((w, i) => (
                  <div key={w} className="sk-flow-step"><i>{i + 1}</i>{w}</div>
                ))}
              </div>
              <h6>输入 / 输出</h6>
              <div className="sk-io">
                <div><i>输入</i><p>{sel.input}</p></div>
                <div><i>输出</i><p>{sel.output}</p></div>
              </div>
            </div>
          )}
        </aside>
      )}

      {/* ═══ 上传技能包弹窗 ═══ */}
      {uploadOpen && (
        <div className="tqa-modal" onClick={() => setUploadOpen(false)}>
          <div className="tqa-mbox sk-mbox" onClick={(e) => e.stopPropagation()}>
            <h3>上传技能包</h3>
            <div className="ms">支持 .zip / .tar.gz 文件包（演示环境不读取真实文件，仅登记包结构）</div>
            <button className="sk-drop" onClick={() => fileInputRef.current?.click()}>
              <Package size={22} />
              <b>{form.pkg || '选择技能包文件'}</b>
              <i>或点击下方「使用演示包」跳过选择</i>
            </button>
            <input
              ref={fileInputRef} type="file" accept=".zip,.tar.gz,.tgz,.md" className="sk-hide"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setForm((m) => ({ ...m, pkg: f.name, name: m.name || f.name.replace(/\.[^.]+$/, '') }));
                  toast(`已读取包文件名：${f.name}（内容不解析，演示登记）`, 'info');
                }
              }}
            />
            <label>技能名称</label>
            <input type="text" value={form.name} placeholder="例：商圈客流态势研判" onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <label>技能分类</label>
            <div className="sk-formchips">
              {(Object.keys(SKILL_CATEGORY_LABEL) as SkillCategory[]).map((c) => (
                <span key={c} className={form.cat === c ? 'on' : ''} onClick={() => setForm({ ...form, cat: c })}>{SKILL_CATEGORY_LABEL[c]}</span>
              ))}
            </div>
            <label>技能说明</label>
            <textarea value={form.desc} placeholder="一句话说明该技能做什么…" onChange={(e) => setForm({ ...form, desc: e.target.value })} />
            <div className="tqa-mrow">
              <button className="tqa-mcancel" onClick={() => setForm({ ...form, pkg: 'demo-skill-pack.zip' })}>使用演示包</button>
              <button className="tqa-mok" onClick={uploadSkill}>上传并入库</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
