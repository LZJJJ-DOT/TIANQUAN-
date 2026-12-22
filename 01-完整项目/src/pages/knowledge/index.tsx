import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard, AudioWaveform, Bot, Workflow, GitMerge, Layers, Library,
  Code2, FlaskConical, Cpu, Settings, X, Search, Scale, BookOpen, Compass, FolderOpen,
  FileText, Send, Sparkles,
} from 'lucide-react';
import type { PageKey } from '../../types';
import { useApp } from '../../store/AppContext';
import { KB_LIST, KNOWLEDGE_DOCS } from '../../data/misc';
import { ALERT_TREND_30D } from '../../data/policeRecords';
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

/* ── 问答数据：全局入口（跨库）与分库题库各自独立；chart 为趋势柱（演示 mock） ── */
interface QaItem { q: string; concl: string; points: string[]; chart?: number[]; chartCap?: string }

const GLOBAL_QA: QaItem[] = [
  {
    q: '最近一个月海淀区警情有什么变化？',
    concl: '海淀警情总量环比上升 6.4%，结构以纠纷与求助类为主，整体平稳可控。',
    points: ['总量 4,382 起，环比 +6.4%（同比 -3.1%）', '纠纷类占比 38% 居首，中关村/五道口商圈集中', '夜间（22-02 时）警情占比下降 2.3 个百分点', '数据来源：警情库（演示模拟），统计窗口近 30 天'],
    chart: ALERT_TREND_30D.map((x) => x.警情量), chartCap: '近 30 天警情量趋势（演示模拟）',
  },
  {
    q: '近30天全市警情趋势如何？',
    concl: '全市警情呈"工作日平稳、周末小幅抬升"的周节律，总量环比基本持平。',
    points: ['日均 1,860 起，环比 +0.8%', '周末商圈聚集类警情抬升约 12%', '电诈类预警持续高位，反诈中心已联动劝阻', '数据来源：警情库 + 舆情监测（演示模拟）'],
    chart: ALERT_TREND_30D.map((x) => x.警情量), chartCap: '近 30 天警情量趋势（演示模拟）',
  },
  {
    q: '重复报警较多的区域有哪些？',
    concl: '重复报警集中在三个商圈点位，多与消费纠纷和噪音扰序相关。',
    points: ['TOP1 三里屯商圈（重复报警 86 次/30 天）', 'TOP2 五道口商圈（74 次），周末夜间为主', 'TOP3 西客站周边（61 次），滞留类求助偏多', '数据来源：警情库重复报警聚类（演示模拟）'],
  },
];

const KB_QA: Record<string, QaItem[]> = {
  'kb-law': [
    { q: '寻衅滋事行为在治安管理处罚法中如何规定？', concl: '治安管理处罚法第 26 条对寻衅滋事设定了处罚档位，情节较重者可并处拘留。',
      points: ['第 26 条：结伙斗殴、追逐拦截他人等寻衅滋事行为', '处 5-10 日拘留，可并处 500 元以下罚款；情节较重 10-15 日并处 1000 元以下罚款', '构成犯罪的依照刑法第 293 条追究刑事责任', '来源：法律法规库 · 治安管理处罚法（演示模拟条文）'] },
    { q: '对赌博行为如何区分治安处罚与刑事立案？', concl: '以营利为目的、为赌博提供条件或参与赌博赌资较大的适用治安处罚；聚众赌博或以赌博为业的涉刑事立案。',
      points: ['治安线：治安管理处罚法第 70 条，赌资较大 5 日以下或 500 元以下', '刑事线：刑法第 303 条聚众赌博/以赌博为业', '区分要点：营利目的、规模、抽头比例与次数', '来源：法律法规库（演示模拟条文）'] },
  ],
  'kb-spec': [
    { q: '接处警回访的时限要求是什么？', concl: '重大警情 24 小时内首次回访，一般警情 3 个工作日内完成回访并记录。',
      points: ['重大敏感警情：处结后 24 小时内回访', '一般警情：3 个工作日内回访，满意度记录入卷', '回访不满意的重新核查并二次反馈', '来源：业务规范库 · 接处警工作规范（演示模拟）'] },
    { q: '案件材料归档有哪些硬性要求？', concl: '案件办结后 30 日内完成归档，材料需齐备（笔录/证据/文书）并电子化同步。',
      points: ['办结后 30 日内归档，超期需审批说明', '纸质/电子双套一致，缺失材料需备注补正', '涉密材料单独立卷、限制查阅范围', '来源：业务规范库 · 案卷归档规范（演示模拟）'] },
  ],
  'kb-guide': [
    { q: '跨库查询的申请流程怎么走？', concl: '在数据融合中心发起跨库查询申请，说明事由与范围，经审批后由 FDE 生成联合查询。',
      points: ['入口：数据融合中心 → 跨库查询 → 新建申请', '必填：事由、涉及库表、时间范围、经办人', '审批通过后 FDE 自动编排，结果留痕可审计', '来源：内部操作指南库（演示模拟）'] },
    { q: '系统权限如何申请与回收？', concl: '权限按岗位最小化原则申请，管理员审批生效；离岗或转岗 3 个工作日内回收。',
      points: ['申请：系统管理 → 权限申请，注明岗位与期限', '审批：单位管理员 + 系统管理员二级', '离岗/转岗 3 个工作日内回收，季度复核', '来源：内部操作指南库（演示模拟）'] },
  ],
  'kb-case': [
    { q: '行政案件办理时限的关键节点？', concl: '行政案件自受理之日起 30 日内办结，重大复杂经批准可延长 30 日。',
      points: ['受案后 30 日内办结；案情重大复杂经批准延长 30 日', '听证告知、处罚决定送达均有独立时限节点', '调解案件调解期限计入办案期限', '来源：办案规范库 · 办理流程规范（演示模拟）'] },
    { q: '证据保全的基本要求有哪些？', concl: '证据保全需两名以上民警进行，注明来源与时间，电子数据需计算完整性校验值。',
      points: ['两名以上民警共同实施，出具保全清单', '电子数据提取需记录哈希校验值与提取过程', '保全后 24 小时内入卷登记', '来源：办案规范库（演示模拟）'] },
  ],
  'kb-doc': [
    { q: '近期涉及商圈纠纷的材料有哪些？', concl: '检索到 3 份相关材料，集中于海淀与朝阳商圈消费纠纷的处结情况说明。',
      points: ['《海淀某商场消费纠纷处结情况说明》（09-12）', '《朝阳商圈警情研判专报》节选（09-08）', '《纠纷类警情回访记录汇编》相关页（09-02）', '来源：文档知识库（演示模拟）'],
      chart: ALERT_TREND_30D.map((x) => x.纠纷类), chartCap: '近 30 天纠纷类警情量（演示模拟）' },
    { q: '情况说明类文档的写作要点？', concl: '情况说明需五要素齐备（时间/地点/人员/经过/结果），一事一文，结论与证据对应。',
      points: ['五要素齐备，时间用 24 小时制精确到分', '一事一文，不在同一份说明中混叙多事', '结论须与附卷证据一一对应', '来源：文档知识库 · 写作模板（演示模拟）'] },
  ],
  'kb-tactic': [
    { q: '视频侦查有哪些常用技战法？', concl: '常用三类：时空碰撞、轨迹追踪、关系人关联，配合卡口与视频结构化使用。',
      points: ['时空碰撞：多点位同时段比对锁定活动轨迹', '轨迹追踪：以人/车特征跨镜头连续跟踪', '关系人关联：同行分析 + 通讯/社交印证', '来源：技战法库 · 视频侦查专题（演示模拟）'] },
    { q: '电信诈骗资金流查控的实战要点？', concl: '以快制快：接报即查三级账户，冻结与回流同步推进，固定电子证据。',
      points: ['一级账户接报 30 分钟内发起查控', '二三级账户顺线扩查，防拆分转移', '全程固定转账记录与终端设备信息', '来源：技战法库 · 反诈专题（演示模拟）'] },
  ],
  'kb-senti': [
    { q: '近期本地舆情有哪些关注热点？', concl: '近一周热点集中在交通管制出行讨论与庙会安保话题，整体温和可控。',
      points: ['春运出行攻略与交通管制讨论（热度 94 万）', '庙会安保与人流管控话题（热度 61 万）', '负面情绪占比 6.2%，未发现串联苗头', '来源：舆情要点库（演示模拟）'],
      chart: ALERT_TREND_30D.map((x) => Math.round(x.警情量 * 0.12)), chartCap: '近 30 天相关话题热度指数（演示模拟）' },
    { q: '涉警舆情的处置要点是什么？', concl: '快报事实、慎报原因、依法处置、滚动发布，线上线下同步。',
      points: ['1 小时内首次发声，事实清楚前不推断原因', '处置与发布同步，避免线上线下两张皮', '每 2 小时滚动跟进直至降温', '来源：舆情要点库 · 处置规范（演示模拟）'] },
  ],
};

/* 自定义问题兜底：按问题+库确定性生成检索型答案（演示 mock） */
function fallbackAnswer(q: string, kbName: string): QaItem {
  let h = 0;
  for (let i = 0; i < q.length; i++) h = (h * 31 + q.charCodeAt(i)) >>> 0;
  const hits = 3 + (h % 7);
  const rel = (60 + (h % 35) / 100).toFixed(2);
  return {
    q,
    concl: `基于「${kbName}」语义检索到 ${hits} 份相关文档，最高相关性 ${rel}，围绕问题归纳如下（演示模拟）。`,
    points: [
      `命中「${kbName}」切片 ${(hits * 6 + (h % 5)).toLocaleString()} 段，Top1 相关性 ${rel}`,
      '要点一：与问题主语直接相关的条文/规范段落（模拟抽取）',
      '要点二：关联案例或操作指引中的对应做法（模拟抽取）',
      `来源：${kbName}（演示环境 · 本地模拟）`,
    ],
    chart: Array.from({ length: 14 }, (_, i) => 30 + ((h >> i % 13) % 55) + i * 2),
    chartCap: '相关文档近 14 天入库/检索热度（演示模拟）',
  };
}

type TabKey = 'docs' | 'qa';

export default function KnowledgePage() {
  const { page, setPage, toast } = useApp();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  useEffect(() => { localStorage.setItem('tqa.theme', theme); }, [theme]);

  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>('docs');
  const [docQ, setDocQ] = useState('');
  const [qa, setQa] = useState<{ q: string; a: QaItem } | null>(null);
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

  /* 提问：preset 命中题库直接用；否则按「当前库/跨库」生成兜底检索答案 */
  const ask = (q: string, preset?: QaItem, kbName = '跨库知识池') => {
    if (!q) return;
    if (chainTimer.current) window.clearInterval(chainTimer.current);
    setQa({ q, a: preset ?? fallbackAnswer(q, kbName) });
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
              <button key={k.id} className="kb-card" onClick={() => { setSel(k.id); setTab('docs'); setDocQ(''); setQa(null); }}>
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
          {/* 骨架占位：待上传的空库位 */}
          <div className="kb-card ghost">
            <div className="kb-c-top">
              <span className="kb-c-ic ghost"><Library size={16} strokeWidth={1.9} /></span>
              <span className="kb-c-name">
                <b>待上传知识库</b>
                <i>库位 · 空闲</i>
              </span>
            </div>
            <p className="kb-c-role">该库位预留：上传制度文件/规范汇编后自动建库切片入库</p>
            <div className="kb-c-ability">
              <span>文档 —</span>
              <span>切片 —</span>
              <span className="ghost-tag">待入库</span>
            </div>
          </div>
        </div>

        {/* 全局智能问答入口卡 */}
        <div className="kb-qa-entry">
          <div className="kb-qa-cap"><Sparkles size={13} />智能问答 · Agentic Search<span className="sub">识别问题 → 拆解查询 → 跨库检索 → 组织答案</span></div>
          <div className="kb-qa-input">
            <input
              placeholder="用自然语言提问，例如：最近一个月海淀区警情有什么变化？"
              onKeyDown={(e) => { if (e.key === 'Enter') { const v = (e.target as HTMLInputElement).value.trim(); if (v) { ask(v, GLOBAL_QA.find((x) => x.q === v)); (e.target as HTMLInputElement).value = ''; } } }}
            />
            <button onClick={() => ask(GLOBAL_QA[0].q, GLOBAL_QA[0])}><Send size={12} />提问</button>
          </div>
          <div className="kb-qa-chips">
            {GLOBAL_QA.map((x) => <span key={x.q} onClick={() => ask(x.q, x)}>{x.q}</span>)}
          </div>
          {qa && (
            <div className="kb-answer in-entry">
              <b>{qa.a.concl}</b>
              {qa.a.chart && (
                <div className="kb-chart">
                  <div className="bars">{qa.a.chart.map((v, i) => <i key={i} style={{ height: `${Math.round(v / Math.max(...qa.a!.chart!) * 100)}%` }} title={String(v)} />)}</div>
                  <span className="cap">{qa.a.chartCap}</span>
                </div>
              )}
              <ul>{qa.a.points.map((p) => <li key={p}>{p}</li>)}</ul>
              <span className="tag">演示环境 · 答案为本地模拟</span>
            </div>
          )}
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
                  placeholder={`针对「${selKb.name}」提问，任意问题均可作答（演示模拟检索）…`}
                  onKeyDown={(e) => { if (e.key === 'Enter') { const v = (e.target as HTMLInputElement).value.trim(); if (v) { ask(v, KB_QA[selKb.id]?.find((x) => x.q === v), selKb.name); (e.target as HTMLInputElement).value = ''; } } }}
                />
                <button onClick={() => { const p = KB_QA[selKb.id]?.[0]; if (p) ask(p.q, p, selKb.name); }}><Send size={12} />提问</button>
              </div>
              <div className="kb-qa-chips in-drawer">
                {(KB_QA[selKb.id] ?? []).map((x) => <span key={x.q} onClick={() => ask(x.q, x, selKb.name)}>{x.q}</span>)}
              </div>
              {qa && (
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
                  {answered && (
                    <div className="kb-answer">
                      <b>{qa.a.concl}</b>
                      {qa.a.chart && (
                        <div className="kb-chart">
                          <div className="bars">{qa.a.chart.map((v, i) => <i key={i} style={{ height: `${Math.round(v / Math.max(...qa.a!.chart!) * 100)}%` }} title={String(v)} />)}</div>
                          <span className="cap">{qa.a.chartCap}</span>
                        </div>
                      )}
                      <ul>{qa.a.points.map((p) => <li key={p}>{p}</li>)}</ul>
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
