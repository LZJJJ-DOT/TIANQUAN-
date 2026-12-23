import { useEffect, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard, AudioWaveform, Bot, Workflow, GitMerge, Layers, Library,
  FlaskConical, Cpu, Settings, X, UserCheck, Gauge, ScanSearch, FileCheck2,
  Lightbulb, Stamp, GitBranch, Link2, Play, Database, FileText,
} from 'lucide-react';
import type { PageKey } from '../../types';
import { useApp } from '../../store/AppContext';
import { TASKS_BASE } from '../../data/misc';
import '../tianquan/tianquan.css';
import './evaluation.css';

/* ═══ 评测与进化（沉浸式 · theme-lab 双主题）═══
 * 售前叙事：三层评测（人工反馈=真值 / 程序化硬指标 / AI 抽检=预警不入真值）
 * + 优化提案闭环（AI 起草 → 人工审批 → Skill 升版 → 黄金样本回归）。
 * 进化闭环管线复用 DFE 同款动态流（节点波次点亮+脉冲）。全 mock，演示环境。 */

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

/* ── mock：评测报告 / 优化提案 ── */
interface EvalReport {
  id: string; taskId: string; time: string;
  human: { verdict: '确认' | '驳回后修正'; note: string };
  metrics: { success: boolean; skillHit: number; duration: string; citations: string };
  aiCheck: { verdict: '通过' | '建议复核'; note: string };
  status: '已归档' | '复核中';
  score: number;
}
const REPORTS: EvalReport[] = [
  { id: 'EV-0231', taskId: 'task-demo1', time: '09-18 14:32', human: { verdict: '确认', note: '报告结论与材料印证一致' }, metrics: { success: true, skillHit: 96, duration: '3分41秒', citations: '6/6 引用校验通过' }, aiCheck: { verdict: '通过', note: '抽检 2 处结论，证据链完整' }, status: '已归档', score: 96 },
  { id: 'EV-0230', taskId: 'task-demo3', time: '09-18 11:08', human: { verdict: '确认', note: '时间轴事件无遗漏' }, metrics: { success: true, skillHit: 92, duration: '2分58秒', citations: '4/4 引用校验通过' }, aiCheck: { verdict: '建议复核', note: 'B 段视频 02:14 事件描述与帧证据弱相关' }, status: '复核中', score: 88 },
  { id: 'EV-0229', taskId: 'task-015', time: '09-17 16:45', human: { verdict: '驳回后修正', note: '升级风险等级评定过低，已人工修正' }, metrics: { success: true, skillHit: 85, duration: '1分52秒', citations: '3/3 引用校验通过' }, aiCheck: { verdict: '通过', note: '修正后结论与历史数据一致' }, status: '已归档', score: 82 },
  { id: 'EV-0228', taskId: 'task-demo4', time: '09-17 10:12', human: { verdict: '确认', note: '四库交叉结果核对无误' }, metrics: { success: true, skillHit: 98, duration: '2分16秒', citations: '8/8 SQL 执行可溯源' }, aiCheck: { verdict: '通过', note: '抽检 3 处联查结果，一致' }, status: '已归档', score: 97 },
  { id: 'EV-0227', taskId: 'task-kbqa', time: '09-16 15:21', human: { verdict: '确认', note: '条文引用准确' }, metrics: { success: true, skillHit: 90, duration: '28秒', citations: '条文真实存在（对库校验）' }, aiCheck: { verdict: '通过', note: '条款适配无幻觉' }, status: '已归档', score: 94 },
  { id: 'EV-0226', taskId: 'task-demo2', time: '09-15 09:40', human: { verdict: '确认', note: '趋势判断与图表一致' }, metrics: { success: true, skillHit: 94, duration: '1分47秒', citations: '5/5 引用校验通过' }, aiCheck: { verdict: '建议复核', note: '环比口径一处未注明统计窗口' }, status: '已归档', score: 90 },
  { id: 'EV-0225', taskId: 'task-016', time: '09-14 18:03', human: { verdict: '确认', note: '联合分析要素齐全' }, metrics: { success: true, skillHit: 88, duration: '4分12秒', citations: '7/7 引用校验通过' }, aiCheck: { verdict: '通过', note: '抽检通过' }, status: '已归档', score: 91 },
  { id: 'EV-0224', taskId: 'task-012', time: '09-13 11:27', human: { verdict: '确认', note: '规范条目适用' }, metrics: { success: true, skillHit: 93, duration: '31秒', citations: '6/6 条文对库校验通过' }, aiCheck: { verdict: '通过', note: '无幻觉' }, status: '已归档', score: 95 },
];

interface Proposal {
  id: string; reportId: string; type: 'skill' | 'prompt' | 'kb';
  title: string; detail: string; impact: string;
  status: '待审批' | '已生效' | '已驳回';
  version?: string; skillId?: string;
}
const PROPOSALS: Proposal[] = [
  { id: 'PR-0087', reportId: 'EV-0230', type: 'skill', title: '调整「视频事件分析」P1 → P2', detail: 'B 段 02:14 误检源于低置信度优先触发，建议降低该 Skill 优先级并由「视频理解」兜底', impact: '影响 案件材料/视频分析 2 个智能体', status: '待审批', skillId: 'sk-video-event' },
  { id: 'PR-0086', reportId: 'EV-0229', type: 'prompt', title: '升级「重复来电研判」风险评级提示词', detail: '在系统提示词中补充"多次纠纷+夜间时段 → 风险上调一档"规则，减少人工修正频次', impact: '影响 智能接处警助手', status: '待审批' },
  { id: 'PR-0085', reportId: 'EV-0226', type: 'prompt', title: '趋势报告补充统计窗口口径说明', detail: '报告模板固定输出"环比/同比 + 统计窗口"，避免口径缺失', impact: '影响 报告生成 Skill', status: '已生效', version: 'v1.5' },
  { id: 'PR-0084', reportId: 'EV-0224', type: 'kb', title: '补录《噪声扰序处置细则（2026 修订）》', detail: '评测发现 2 次询问未命中最新修订条款，建议入库并重建索引', impact: '影响 法律法规库', status: '已生效', version: '2026-09-14 入库' },
  { id: 'PR-0083', reportId: 'EV-0228', type: 'skill', title: 'DFE 联查模板固化为 Skill', detail: '四库联查的查询结构高频复用，固化为可装配 Skill', impact: '新增 数据融合 Skill', status: '已生效', version: 'v1.0' },
];

const PIPE_NODES: { key: string; name: string; tool: string; icon: LucideIcon; desc: string }[] = [
  { key: 'run', name: '任务执行', tool: '天权助手', icon: Play, desc: '多智能体协同完成任务，人工确认/驳回' },
  { key: 'collect', name: '评测采集', tool: 'Collector', icon: Database, desc: '人工反馈 + 硬指标 + AI 抽检三层汇聚' },
  { key: 'report', name: '评测报告', tool: 'Evaluator', icon: FileText, desc: '确定性指标为主，抽检结论仅作预警' },
  { key: 'proposal', name: '优化提案', tool: 'GLM-5.3', icon: Lightbulb, desc: 'AI 起草：调装配 / 升提示词 / 补知识库' },
  { key: 'approve', name: '人工审批', tool: '民警', icon: Stamp, desc: 'AI 提建议、人拍板、平台留痕' },
  { key: 'release', name: '升版回归', tool: 'Regress', icon: GitBranch, desc: 'Skill 升版 + 黄金样本回归通过后发布' },
];

const METRICS = [
  { label: '任务成功率', value: '96.8%', trend: '+1.2pp', up: true },
  { label: '人工确认率', value: '19%', trend: '-15pp / 8周', up: true },  /* 下降=越来越可信 */
  { label: 'Skill 周调用', value: '8,530', trend: '+9.4%', up: true },
  { label: '黄金样本库', value: '1,286', trend: '+63 本周', up: true },
];

const TYPE_ICON: Record<Proposal['type'], typeof Lightbulb> = { skill: Workflow, prompt: FileCheck2, kb: Library };
const TYPE_LABEL: Record<Proposal['type'], string> = { skill: 'Skill 装配', prompt: '提示词', kb: '知识库' };

export default function EvaluationPage() {
  const { page, setPage, toast } = useApp();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  useEffect(() => { localStorage.setItem('tqa.theme', theme); }, [theme]);

  const [sel, setSel] = useState<EvalReport | null>(null);
  const [tab, setTab] = useState<'detail' | 'proposals'>('detail');
  const [proposals, setProposals] = useState<Proposal[]>(PROPOSALS);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && sel) setSel(null); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [sel]);

  const decide = (p: Proposal, ok: boolean) => {
    setProposals((ps) => ps.map((x) => (x.id === p.id
      ? { ...x, status: ok ? '已生效' : '已驳回', ...(ok ? { version: 'v1.1' } : {}) }
      : x)));
    toast(ok ? `提案 ${p.id} 已审批生效：${p.title}（回归通过后发布）` : `提案 ${p.id} 已驳回（留痕）`, ok ? 'success' : 'info');
  };
  const gotoSkills = () => { window.location.hash = '#/skills'; setPage('skills'); };
  const pending = proposals.filter((p) => p.status === '待审批');

  return (
    <div className="tqa-root ev-root" data-theme={theme}>
      {/* ═══ 顶栏 ═══ */}
      <div className="tqa-bar">
        <span className="tqa-tt">评测与进化</span>
        <button className={`tqa-tb${theme === 't1' ? ' active' : ''}`} data-t="t1" onClick={() => setTheme('t1')}>
          <i style={{ background: '#4D6BFE' }} />曜石·蓝焰
        </button>
        <button className={`tqa-tb${theme === 't3' ? ' active' : ''}`} data-t="t3" onClick={() => setTheme('t3')}>
          <i style={{ background: '#DCE9FA' }} />晨雾·琉白
        </button>
        <span style={{ flex: 1 }} />
        <span className="tqa-tb" style={{ cursor: 'default' }}>演示环境 · 数据均为本地模拟</span>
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
      <div className="ev-body">
        <div className="ev-pgh">
          <h1>评测与进化</h1>
          <span className="sub">EVALUATION &amp; EVOLUTION · AI 出活，人拍板，平台留痕</span>
          <span className="cnt">评测报告 {REPORTS.length} · 待审批提案 {pending.length}</span>
        </div>

        {/* 平台指标带 */}
        <div className="ev-metrics">
          {METRICS.map((m) => (
            <div key={m.label} className="ev-metric">
              <i>{m.label}</i>
              <b>{m.value}</b>
              <span className={m.up ? 'up' : 'down'}>{m.trend}</span>
            </div>
          ))}
        </div>

        {/* 进化闭环：DFE 同款动态管线（类名复用 datafusion.css） */}
        <div className="dfe-pipe">
          <div className="dfe-pipe-cap">进化闭环 · 用得越久越可信（人工确认率 34% → 19%）</div>
          <div className="dfe-pipe-flow">
            <span className="dfe-pipe-endpoint src" style={{ animationDelay: '0ms' }}>任务与反馈</span>
            {PIPE_NODES.map((p, i) => (
              <span key={p.key} style={{ display: 'contents' }}>
                {i > 0 && (
                  <span className="dfe-pipe-link" style={{ animationDelay: `${i * 90 + 60}ms` }}>
                    <i className="pl" style={{ animationDelay: `${i * 0.4}s` }} />
                  </span>
                )}
                <div className="dfe-pipe-node" title={p.desc} style={{ animationDelay: `${i * 90}ms, ${360 + i * 400}ms` }}>
                  <span className="np-ic"><p.icon size={13} /></span>
                  <b>{p.name}</b>
                  <i>{p.tool}</i>
                </div>
              </span>
            ))}
            <span className="dfe-pipe-link" style={{ animationDelay: `${PIPE_NODES.length * 90 + 60}ms` }}>
              <i className="pl" style={{ animationDelay: `${PIPE_NODES.length * 0.4}s` }} />
            </span>
            <span className="dfe-pipe-endpoint dst" style={{ animationDelay: `${PIPE_NODES.length * 90 + 120}ms` }}>黄金样本库</span>
          </div>
          <div className="dfe-pipe-note">三层评测：人工反馈=真值 · 硬指标=程序校验（引用对库/SQL 可溯源）· AI 抽检=预警不入真值；优化由 AI 起草、民警审批、留痕可回滚</div>
        </div>

        {/* 优化提案队列 */}
        <div className="ev-props">
          <div className="ev-props-cap">
            优化提案队列 · 待审批 {pending.length}
            <span className="sub">AI 起草 → 人工审批 → 升版回归</span>
          </div>
          <div className="ev-props-list">
            {proposals.map((p) => {
              const I = TYPE_ICON[p.type];
              return (
                <div key={p.id} className={`ev-prop${p.status !== '待审批' ? ' done' : ''}`}>
                  <span className="ev-prop-ic"><I size={13} /></span>
                  <div className="bd">
                    <b>{p.title}<i className="ty">{TYPE_LABEL[p.type]}</i></b>
                    <p>{p.detail}</p>
                    <i className="im">{p.id} · 源自 {p.reportId} · {p.impact}{p.version ? ` · ${p.version}` : ''}</i>
                  </div>
                  {p.status === '待审批' ? (
                    <div className="ops">
                      <button className="ok" onClick={() => decide(p, true)}>通过并生效</button>
                      <button className="no" onClick={() => decide(p, false)}>驳回</button>
                    </div>
                  ) : (
                    <div className="st">
                      <span className={`bdg ${p.status === '已生效' ? 'ok' : 'no'}`}>{p.status}</span>
                      {p.status === '已生效' && (
                        <button className="lnk" onClick={gotoSkills}><Link2 size={10} />查看 Skill</button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 评测报告：评测采集层的产物（每次任务一份），点击下钻三层明细 */}
        <div className="ev-reports-cap">
          评测报告 · 每次任务一份
          <span className="sub">点击卡片下钻三层评测明细 · 人工确认后的任务沉淀为黄金样本</span>
        </div>
        <div className="ev-grid">
          {REPORTS.map((r) => {
            const task = TASKS_BASE.find((t) => t.id === r.taskId);
            return (
              <button key={r.id} className="ev-card" onClick={() => { setSel(r); setTab('detail'); }}>
                <div className="ev-c-top">
                  <span className="ev-c-ic"><FileCheck2 size={16} strokeWidth={1.9} /></span>
                  <span className="ev-c-name">
                    <b>{task?.title ?? r.taskId}</b>
                    <i>{r.id} · {r.time}</i>
                  </span>
                  <span className={`ev-bdg ${r.status === '已归档' ? 'ok' : 'warn'}`}>{r.status}</span>
                </div>
                <div className="ev-c-layers">
                  <span className="on"><UserCheck size={11} />人工 {r.human.verdict}</span>
                  <span className="on"><Gauge size={11} />指标 {r.metrics.success ? '通过' : '—'}</span>
                  <span className={r.aiCheck.verdict === '通过' ? 'on' : 'warn'}>
                    <ScanSearch size={11} />抽检 {r.aiCheck.verdict}
                  </span>
                </div>
                <div className="ev-c-foot">
                  <span>综合 <b>{r.score}</b></span>
                  <span>Skill 命中 <b>{r.metrics.skillHit}%</b></span>
                  <span>耗时 <b>{r.metrics.duration}</b></span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ═══ 报告详情抽屉 ═══ */}
      <div className={`ev-mask${sel ? ' open' : ''}`} onClick={() => setSel(null)} />
      {sel && (
        <aside className={`ev-drawer${sel ? ' open' : ''}`}>
          <header className="ev-d-hd">
            <span className="ev-c-ic lg"><FileCheck2 size={22} strokeWidth={1.9} /></span>
            <div className="tt">
              <b>{TASKS_BASE.find((t) => t.id === sel.taskId)?.title ?? sel.taskId}</b>
              <i><span className="mt">{`${sel.id} · ${sel.time} · 综合 ${sel.score} 分 · ${sel.status}`}</span></i>
            </div>
            <button className="ev-x" onClick={() => setSel(null)}><X size={15} /></button>
          </header>

          <nav className="ev-tabs">
            <button className={`ev-tab${tab === 'detail' ? ' on' : ''}`} onClick={() => setTab('detail')}>三层评测</button>
            <button className={`ev-tab${tab === 'proposals' ? ' on' : ''}`} onClick={() => setTab('proposals')}>
              关联提案（{proposals.filter((p) => p.reportId === sel.id).length}）
            </button>
          </nav>

          {tab === 'detail' ? (
            <div className="ev-d-bd">
              <div className="ev-layer">
                <h6><UserCheck size={12} />人工反馈 · 真值层</h6>
                <p>{sel.human.verdict} —— {sel.human.note}</p>
                <i>来源：任务流人工确认/驳回按钮，民警把关</i>
              </div>
              <div className="ev-layer">
                <h6><Gauge size={12} />程序化硬指标 · 校验层</h6>
                <div className="ev-kv"><span>Skill 命中率</span><b>{sel.metrics.skillHit}%</b></div>
                <div className="ev-kv"><span>耗时</span><b>{sel.metrics.duration}</b></div>
                <div className="ev-kv"><span>引用校验</span><b>{sel.metrics.citations}</b></div>
                <i>程序直接对库校验（条文真实存在 / SQL 可溯源），不经模型主观判断</i>
              </div>
              <div className={`ev-layer${sel.aiCheck.verdict === '建议复核' ? ' warn' : ''}`}>
                <h6><ScanSearch size={12} />AI 抽检 · 预警层{sel.aiCheck.verdict === '建议复核' && <em>建议人工复核</em>}</h6>
                <p>{sel.aiCheck.note}</p>
                <i>评测智能体抽样质检：结论只作预警进复核队列，不直接改评价、不触发改动</i>
              </div>
            </div>
          ) : (
            <div className="ev-d-bd">
              {proposals.filter((p) => p.reportId === sel.id).map((p) => (
                <div key={p.id} className="ev-prop in-drawer">
                  <div className="bd">
                    <b>{p.title}</b>
                    <p>{p.detail}</p>
                    <i className="im">{p.id} · {p.impact} · {p.status}{p.version ? ` · ${p.version}` : ''}</i>
                  </div>
                </div>
              ))}
              {proposals.filter((p) => p.reportId === sel.id).length === 0 && (
                <div className="ev-none">本报告暂未触发优化提案（指标均在阈值内）</div>
              )}
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
