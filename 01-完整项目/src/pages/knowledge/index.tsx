import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard, AudioWaveform, Bot, Workflow, GitMerge, Layers, Library,
  Code2, FlaskConical, Cpu, Settings, X, Search, Scale, BookOpen, Compass, FolderOpen,
  FileText, Send, Sparkles,
} from 'lucide-react';
import type { PageKey } from '../../types';
import { useApp } from '../../store/AppContext';
import { KB_LIST, KNOWLEDGE_DOCS } from '../../data/misc';
import '../tianquan/tianquan.css';
import './knowledge.css';

/* ═══ 知识库（沉浸式 · theme-lab 双主题）═══
 * 知识库卡片网格 + 详情抽屉双 Tab：文档列表（检索过滤）/ 智能问答
 * （Agentic Search 执行链逐步点亮 → 结论要点，演示环境为 mock 流程）。 */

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
      { key: 'zcode', name: 'Zcode 智能研发', icon: Code2 },
      { key: 'evaluation', name: '评测与进化', icon: FlaskConical },
      { key: 'models', name: '模型与工具', icon: Cpu },
      { key: 'admin', name: '系统管理', icon: Settings },
    ],
  },
];

const KB_TILE: Record<string, { icon: typeof Scale; tile: string }> = {
  scale: { icon: Scale, tile: 'linear-gradient(135deg,#D97706,#FBBF24)' },
  book: { icon: BookOpen, tile: 'linear-gradient(135deg,#3D5AFE,#7B9CFF)' },
  compass: { icon: Compass, tile: 'linear-gradient(135deg,#0D9488,#2DD4BF)' },
  folder: { icon: FolderOpen, tile: 'linear-gradient(135deg,#6366F1,#A5B4FC)' },
  file: { icon: FileText, tile: 'linear-gradient(135deg,#0891B2,#22D3EE)' },
};

const CHAIN: { agent: string; label: string }[] = [
  { agent: 'master', label: '识别问题' },
  { agent: 'master', label: '拆解查询' },
  { agent: 'data', label: '查询警情库' },
  { agent: 'data', label: '统计分析' },
  { agent: 'data', label: '趋势分析' },
  { agent: 'report', label: '组织答案' },
];

const QUESTIONS = [
  '最近一个月海淀区警情有什么变化？',
  '近30天全市警情趋势如何？',
  '重复报警较多的区域有哪些？',
];

const MOCK_ANSWERS: Record<string, { concl: string; points: string[] }> = {
  '最近一个月海淀区警情有什么变化？': {
    concl: '海淀警情总量环比上升 6.4%，结构以纠纷与求助类为主，整体平稳可控。',
    points: ['总量 4,382 起，环比 +6.4%（同比 -3.1%）', '纠纷类占比 38% 居首，中关村/五道口商圈集中', '夜间（22-02 时）警情占比下降 2.3 个百分点', '数据来源：警情库（演示模拟），统计窗口近 30 天'],
  },
  '近30天全市警情趋势如何？': {
    concl: '全市警情呈"工作日平稳、周末小幅抬升"的周节律，总量环比基本持平。',
    points: ['日均 1,860 起，环比 +0.8%', '周末商圈聚集类警情抬升约 12%', '电诈类预警持续高位，反诈中心已联动劝阻', '数据来源：警情库 + 舆情监测（演示模拟）'],
  },
  '重复报警较多的区域有哪些？': {
    concl: '重复报警集中在三个商圈点位，多与消费纠纷和噪音扰序相关。',
    points: ['TOP1 三里屯商圈（重复报警 86 次/30 天）', 'TOP2 五道口商圈（74 次），周末夜间为主', 'TOP3 西客站周边（61 次），滞留类求助偏多', '数据来源：警情库重复报警聚类（演示模拟）'],
  },
};

type TabKey = 'docs' | 'qa';

export default function KnowledgePage() {
  const { page, setPage, toast } = useApp();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  useEffect(() => { localStorage.setItem('tqa.theme', theme); }, [theme]);

  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>('docs');
  const [docQ, setDocQ] = useState('');
  const [question, setQuestion] = useState('');
  const [chainStep, setChainStep] = useState(-1);
  const [answered, setAnswered] = useState(false);
  const chainTimer = useRef<number | null>(null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && sel) setSel(null); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [sel]);
  useEffect(() => () => { if (chainTimer.current) window.clearInterval(chainTimer.current); }, []);

  const selKb = sel ? KB_LIST.find((k) => k.id === sel) : null;
  const docs = useMemo(() => {
    if (!selKb) return [];
    const kw = docQ.trim();
    return KNOWLEDGE_DOCS.filter((d) => d.kb === selKb.name && (!kw || d.title.includes(kw)));
  }, [selKb, docQ]);

  const ask = (q: string) => {
    if (!q) return;
    if (chainTimer.current) window.clearInterval(chainTimer.current);
    setQuestion(q);
    setAnswered(false);
    setChainStep(0);
    let step = 0;
    chainTimer.current = window.setInterval(() => {
      step += 1;
      setChainStep(step);
      if (step >= CHAIN.length) {
        if (chainTimer.current) window.clearInterval(chainTimer.current);
        setAnswered(true);
      }
    }, 420);
  };
  const answer = MOCK_ANSWERS[question];

  return (
    <div className="tqa-root kb-root" data-theme={theme}>
      {/* ═══ 顶栏 ═══ */}
      <div className="tqa-bar">
        <span className="tqa-tt">知识库</span>
        <button className={`tqa-tb${theme === 't1' ? ' active' : ''}`} data-t="t1" onClick={() => setTheme('t1')}>
          <i style={{ background: '#4D6BFE' }} />曜石·蓝焰
        </button>
        <button className={`tqa-tb${theme === 't3' ? ' active' : ''}`} data-t="t3" onClick={() => setTheme('t3')}>
          <i style={{ background: '#DCE9FA' }} />晨雾·琉白
        </button>
        <span style={{ flex: 1 }} />
        <span className="tqa-tb" style={{ cursor: 'default' }}>演示环境 · 数据均为本地模拟</span>
        <button className="kb-cta" onClick={() => toast('知识库文档入库流程将在正式版提供（演示环境）', 'info')}>＋ 文档入库</button>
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
      <div className="kb-body">
        <div className="kb-pgh">
          <h1>知识库</h1>
          <span className="sub">KNOWLEDGE · Agentic Search：提问即分析</span>
          <span className="cnt">{KB_LIST.length} 库 · {KB_LIST.reduce((a, k) => a + k.docs, 0).toLocaleString()} 文档</span>
        </div>

        <div className="kb-grid">
          {KB_LIST.map((k) => {
            const T = KB_TILE[k.icon] ?? KB_TILE.file;
            return (
              <button key={k.id} className="kb-card" onClick={() => { setSel(k.id); setTab('docs'); setDocQ(''); }}>
                <div className="kb-c-top">
                  <span className="kb-c-ic" style={{ background: T.tile }}><T.icon size={16} strokeWidth={1.9} /></span>
                  <span className="kb-c-name">
                    <b>{k.name}</b>
                    <i>{k.id} · 更新 {k.updated}</i>
                  </span>
                </div>
                <p className="kb-c-role">{k.desc}</p>
                <div className="kb-c-ability">
                  <span>文档 {k.docs.toLocaleString()}</span>
                  <span>切片 {k.chunks.toLocaleString()}</span>
                  <span className="ok"><i className="kb-dot" />已入库</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* 全局智能问答入口卡 */}
        <div className="kb-qa-entry">
          <div className="kb-qa-cap"><Sparkles size={13} />智能问答 · Agentic Search<span className="sub">识别问题 → 拆解查询 → 跨库检索 → 组织答案</span></div>
          <div className="kb-qa-input">
            <input
              placeholder="用自然语言提问，例如：最近一个月海淀区警情有什么变化？"
              onKeyDown={(e) => { if (e.key === 'Enter') ask((e.target as HTMLInputElement).value.trim() || QUESTIONS[0]); }}
            />
            <button onClick={() => ask(QUESTIONS[0])}><Send size={12} />提问</button>
          </div>
          <div className="kb-qa-chips">
            {QUESTIONS.map((q) => <span key={q} onClick={() => ask(q)}>{q}</span>)}
          </div>
        </div>
      </div>

      {/* ═══ 详情抽屉 ═══ */}
      <div className={`kb-mask${sel ? ' open' : ''}`} onClick={() => setSel(null)} />
      {selKb && (
        <aside className={`kb-drawer${sel ? ' open' : ''}`}>
          <header className="kb-d-hd">
            <span className="kb-c-ic lg" style={{ background: (KB_TILE[selKb.icon] ?? KB_TILE.file).tile }}>
              {(() => { const I = (KB_TILE[selKb.icon] ?? KB_TILE.file).icon; return <I size={22} strokeWidth={1.9} />; })()}
            </span>
            <div className="tt">
              <b>{selKb.name}</b>
              <i><span className="mt">{`${selKb.id} · ${selKb.docs.toLocaleString()} 文档 · ${selKb.chunks.toLocaleString()} 切片 · 更新 ${selKb.updated}`}</span></i>
            </div>
            <button className="kb-x" onClick={() => setSel(null)}><X size={15} /></button>
          </header>

          <nav className="kb-tabs">
            <button className={`kb-tab${tab === 'docs' ? ' on' : ''}`} onClick={() => setTab('docs')}>文档列表</button>
            <button className={`kb-tab${tab === 'qa' ? ' on' : ''}`} onClick={() => setTab('qa')}>本库问答</button>
          </nav>

          {tab === 'docs' ? (
            <div className="kb-d-bd">
              <label className="kb-doc-search">
                <Search size={11} />
                <input value={docQ} placeholder={`检索 ${selKb.name} 文档标题…`} onChange={(e) => setDocQ(e.target.value)} />
              </label>
              <div className="kb-docs">
                {docs.map((d) => (
                  <div key={d.id} className="kb-doc">
                    <b><FileText size={11} />{d.title}<i className="ty">{d.type}</i></b>
                    <span>{d.id} · {d.date} · {d.chunks} 切片 · {d.status}</span>
                  </div>
                ))}
                {docs.length === 0 && <div className="kb-doc-none">没有匹配的文档</div>}
              </div>
            </div>
          ) : (
            <div className="kb-d-bd">
              <div className="kb-qa-input in-drawer">
                <input
                  placeholder="针对本库提问（演示为全局 Agentic Search 流程）…"
                  onKeyDown={(e) => { if (e.key === 'Enter') ask((e.target as HTMLInputElement).value.trim() || QUESTIONS[0]); }}
                />
                <button onClick={() => ask(QUESTIONS[0])}><Send size={12} />提问</button>
              </div>
              {question && (
                <>
                  <h6>执行链</h6>
                  <div className="kb-chain">
                    {CHAIN.map((c, i) => (
                      <div key={c.label} className={`kb-chain-step${i < chainStep ? ' done' : i === chainStep ? ' cur' : ''}`}>
                        <i>{i < chainStep ? '✓' : i + 1}</i>
                        <span>{c.label}</span>
                        <em>{c.agent}</em>
                      </div>
                    ))}
                  </div>
                  {answered && answer && (
                    <div className="kb-answer">
                      <b>{answer.concl}</b>
                      <ul>{answer.points.map((p) => <li key={p}>{p}</li>)}</ul>
                      <span className="tag">演示环境 · 答案为本地模拟</span>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
