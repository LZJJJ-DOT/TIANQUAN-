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
  live?: boolean; taskTitle?: string; /* 本会话实时报告（真值桥生成） */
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
  id: string; reportId: string; type: 'skill' | 'prompt' | 'kb' | 'newskill';
  title: string; detail: string; impact: string;
  status: '待审批' | '已生效' | '已驳回';
  version?: string; skillId?: string;
}
const PROPOSALS: Proposal[] = [
  { id: 'PR-0089', reportId: 'EV-0229', type: 'newskill', title: '固化「重复报警研判 SOP」为新 Skill', detail: '近 30 天 12 次同类任务轨迹收敛（人工修正集中于第 3 步：应先历史警情聚类、再评级）；建议将民警验证过的编排轨迹固化为可装配 Skill，主控下次编排直接调用，不再从零摸索', impact: '新增 Skill · 装配至主控 P1 · 关联黄金样本 12 条', status: '待审批' },
  { id: 'PR-0087', reportId: 'EV-0230', type: 'skill', title: '调整「区域事件识别」P1 → P2', detail: 'B 段 02:14 聚集误检源于低置信度优先触发，建议降低该 Skill 优先级并由「视频理解」兜底', impact: '影响 案件材料/视频分析 2 个智能体', status: '待审批', skillId: 'sk-area-event' },
  { id: 'PR-0086', reportId: 'EV-0229', type: 'prompt', title: '升级「重复来电研判」风险评级提示词', detail: '在系统提示词中补充"多次纠纷+夜间时段 → 风险上调一档"规则，减少人工修正频次', impact: '影响 智能接处警助手', status: '待审批' },
  { id: 'PR-0085', reportId: 'EV-0226', type: 'prompt', title: '趋势报告补充统计窗口口径说明', detail: '报告模板固定输出"环比/同比 + 统计窗口"，避免口径缺失', impact: '影响 报告生成 Skill', status: '已生效', version: 'v1.5' },
  { id: 'PR-0084', reportId: 'EV-0224', type: 'kb', title: '补录《噪声扰序处置细则（2026 修订）》', detail: '评测发现 2 次询问未命中最新修订条款，建议入库并重建索引', impact: '影响 法律法规库', status: '已生效', version: '2026-09-14 入库' },
  { id: 'PR-0083', reportId: 'EV-0228', type: 'skill', title: 'DFE 联查模板固化为 Skill', detail: '四库联查的查询结构高频复用，固化为可装配 Skill', impact: '新增 数据融合 Skill', status: '已生效', version: 'v1.0' },
];

const PIPE_NODES: { key: string; name: string; tool: string; icon: LucideIcon; desc: string }[] = [
  { key: 'run', name: '任务执行', tool: '天权助手', icon: Play, desc: '多智能体协同完成任务，人工确认/驳回' },
  { key: 'collect', name: '评测采集', tool: 'Collector', icon: Database, desc: '人工反馈 + 硬指标 + AI 抽检三层汇聚' },
  { key: 'report', name: '评测报告', tool: 'Evaluator', icon: FileText, desc: '确定性指标为主，抽检结论仅作预警' },
  { key: 'proposal', name: '优化提案', tool: 'GLM-5.3', icon: Lightbulb, desc: 'AI 起草：调装配 / 升提示词 / 补知识库 / 固化轨迹为 Skill' },
  { key: 'approve', name: '人工审批', tool: '民警', icon: Stamp, desc: 'AI 提建议、人拍板、平台留痕' },
  { key: 'release', name: '升版回归', tool: 'Regress', icon: GitBranch, desc: 'Skill 升版 + 黄金样本回归通过后发布' },
];

const METRICS = [
  { label: '任务成功率', value: '96.8%', trend: '+1.2pp', up: true },
  { label: '人工确认率', value: '19%', trend: '-15pp / 8周', up: true },  /* 下降=越来越可信 */
  { label: 'Skill 周调用', value: '8,530', trend: '+9.4%', up: true },
  { label: '黄金样本库', value: '1,286', trend: '+63 本周', up: true, click: true },
];

/* ── mock：黄金样本库（人工确认/修正沉淀 · 升版回归的确定性比对基准）── */
interface GoldenSample {
  id: string; kind: 'confirm' | 'correct' | 'schema'; from: string; time: string;
  q: string; dossier?: string; out: string;
  fix?: { label: string; from: string; to: string };
  checks: string[]; history: string[]; retired?: boolean;
  born?: string; /* 沉淀履历：本样本参与催生了哪个资产（轨迹固化的原料身份） */
}
const SAMPLES: GoldenSample[] = [
  { id: 'GS-0831', kind: 'correct', from: 'EV-0229', time: '09-17', q: '评估该重复报警主体的升级风险', dossier: 'A110108-hd-2026-0912 · 11 素材', out: '风险等级：高（夜间时段 + 同址三次纠纷，建议列管关注）', fix: { label: '风险等级', from: '中', to: '高' }, checks: ['法条引用 2/2 对库存在', 'SQL 可溯源（警情簇聚合）', '统计窗口 30 天'], history: ['v1.3 ✓', 'v1.4 ✓', 'v1.5 ✓ 现行'], born: '本样本参与催生 Skill「重复报警研判 SOP」（PR-0089 · 轨迹固化的原料）' },
  { id: 'GS-0830', kind: 'schema', from: 'EV-0228', time: '09-17', q: '近 30 天四库联查：纠纷类警情趋势', out: '环比 -6.2%，聚集热点 2 处，均已下发核查', checks: ['SQL 8/8 可溯源', '字段映射 bjlx → bjlx_big∥bjlx_small（schema 变更后重验）', '统计窗口 30 天'], history: ['v1.2 ✓ 变更回归', 'v1.3 ✓', 'v1.4 ✓', 'v1.5 ✓ 现行'] },
  { id: 'GS-0829', kind: 'correct', from: 'EV-0226', time: '09-15', q: '输出近 30 天全市警情趋势分析报告', out: '趋势平稳，周三/夜间双峰，两类纠纷上升', fix: { label: '环比口径', from: '未注明统计窗口', to: '环比（30 天 vs 前 30 天）' }, checks: ['图表数据 5/5 与库一致', '统计窗口已注明', '引用校验通过'], history: ['v1.4 ✓', 'v1.5 ✓ 现行'], born: '本样本参与催生提示词规则（PR-0085 · 统计窗口口径）' },
  { id: 'GS-0828', kind: 'confirm', from: 'EV-0231', time: '09-18', q: '海淀某警情综合分析（材料+视频+历史）', dossier: 'A110105-cy-2026-0917 · 6 素材', out: '初步情况报告：事件时间线 + 三方证言互证', checks: ['时间轴 12 事件无遗漏', '视频证据 3 段对齐', '引用 6/6 校验通过'], history: ['v1.3 ✓', 'v1.4 ✓', 'v1.5 ✓ 现行'] },
  { id: 'GS-0827', kind: 'confirm', from: 'EV-0230', time: '09-18', q: '分析某点位 3 段监控视频，识别聚集/快速移动事件', out: '事件时间轴：聚集 2 次、快速移动 1 次', checks: ['帧证据对齐 4/5（1 处待复核）', '引用校验通过'], history: ['v1.5 ✓ 现行'] },
  { id: 'GS-0826', kind: 'confirm', from: 'EV-0227', time: '09-16', q: '噪声扰序处置的法规适用', out: '适用《治安管理处罚法》第 58 条及 2026 修订细则', checks: ['条文真实存在（对库校验）', '修订版本为最新', '条款适配无幻觉'], history: ['v1.4 ✓', 'v1.5 ✓ 现行'] },
  { id: 'GS-0825', kind: 'confirm', from: 'EV-0225', time: '09-14', q: '多模态联合分析：录音+流水+截图', dossier: 'A110000-fz-2026-0919 · 6 素材', out: '话术特征命中 3 类，账户流水异常 2 笔', checks: ['要素 7/7 齐全', '引用校验通过', 'SQL 可溯源'], history: ['v1.4 ✓', 'v1.5 ✓ 现行'] },
  { id: 'GS-0824', kind: 'confirm', from: 'EV-0224', time: '09-13', q: '执法办案规范条目适用查询', out: '规范条目 6 项，适用场景匹配', checks: ['条目对库校验 6/6', '版本为现行有效'], history: ['v1.3 ✓', 'v1.4 ✓', 'v1.5 ✓ 现行'] },
  { id: 'GS-0823', kind: 'correct', from: 'EV-0223', time: '09-12', q: '电诈预警对象资金风险分级', out: '分级：高风险 1 名、中风险 2 名', fix: { label: '分级依据', from: '仅话术特征', to: '话术 + 账户流水异常（双因子）' }, checks: ['双因子判定可溯源', '引用校验通过'], history: ['v1.4 ✓', 'v1.5 ✓ 现行'] },
  { id: 'GS-0822', kind: 'confirm', from: 'EV-0222', time: '09-11', q: '重点区域人流聚集风险研判', out: '周末 19-21 时段风险上升，建议加派巡组', checks: ['数据源 3 处可溯源', '统计窗口 7 天'], history: ['v1.3 ✓', 'v1.4 ✓', 'v1.5 ✓ 现行'] },
  { id: 'GS-0821', kind: 'schema', from: 'EV-0221', time: '09-10', q: '接处警数据周环比统计', out: '环比 +3.1%，纠纷类占比上升', checks: ['字段映射 cdsj→dtime（变更后重验）', 'SQL 可溯源'], history: ['v1.2 ✓ 变更回归', 'v1.3 ✓', 'v1.4 ✓', 'v1.5 ✓ 现行'] },
  { id: 'GS-0820', kind: 'confirm', from: 'EV-0220', time: '09-08', q: '旧口径（90 天）趋势复盘', out: '—', checks: ['业务口径已切换为 30 天'], history: ['v1.3 ✓', 'v1.4 ✓'], retired: true },
];
const KIND_META: Record<GoldenSample['kind'], { label: string; cls: string }> = {
  confirm: { label: '确认样本', cls: 'ok' },
  correct: { label: '驳回修正', cls: 'fix' },
  schema: { label: 'Schema 变更', cls: 'sch' },
};

const TYPE_ICON: Record<Proposal['type'], typeof Lightbulb> = { skill: Workflow, prompt: FileCheck2, kb: Library, newskill: GitBranch };
const TYPE_LABEL: Record<Proposal['type'], string> = { skill: 'Skill 装配', prompt: '提示词', kb: '知识库', newskill: '轨迹固化' };

/* DFE 漂移生成的重映射提案（dfe.drift.v1='1' 时置顶呈现；批准后置 '2' → DFE 红点消失） */
const DRIFT_PROPOSAL: Proposal = {
  id: 'PR-0088', reportId: 'EV-0230', type: 'skill',
  title: 'DFE 重映射：bjlx → bjlx_big ∥ bjlx_small',
  detail: '110 警情库 schema 变更（报警类型字段拆分为大类/小类），DFE 已起草联映射规则并冻结受影响管道；本提案通过后解冻，黄金样本回归通过后发布新契约版本',
  impact: '影响 ods.alarm · 语义「报警类型」 · 警情趋势统计 Skill', status: '待审批',
};

export default function EvaluationPage() {
  const { page, setPage, toast } = useApp();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  useEffect(() => { localStorage.setItem('tqa.theme', theme); }, [theme]);

  const [sel, setSel] = useState<EvalReport | null>(null);
  const [tab, setTab] = useState<'detail' | 'proposals' | 'samples'>('detail');
  /* 基线报告可变：提案生效 → 源报告处置联动（复核中 → 已归档） */
  const [baseReports, setBaseReports] = useState<EvalReport[]>(REPORTS);
  const [proposals, setProposals] = useState<Proposal[]>(() =>
    localStorage.getItem('dfe.drift.v1') === '1' ? [DRIFT_PROPOSAL, ...PROPOSALS] : [...PROPOSALS]);
  const [samples, setSamples] = useState<GoldenSample[]>(SAMPLES);
  const [samp, setSamp] = useState<GoldenSample | null>(null);
  const [sampTab, setSampTab] = useState<'all' | GoldenSample['kind'] | 'retired'>('all');
  /* 天权助手确认/驳回的跨页真值流入（localStorage 桥，模式同 dfe.drift.v1） */
  const [feedback] = useState<{ task: string; title: string; act: string; reason?: string; t: number }[]>(() => {
    try { return JSON.parse(localStorage.getItem('eval.feedback.v1') ?? '[]'); } catch { return []; }
  });

  /* 本会话任务 → 实时评测报告（人工层=真值桥原话；硬指标/抽检按会话采集口径呈现） */
  const liveReports: EvalReport[] = feedback.map((f, i) => {
    const d = new Date(f.t);
    const p2 = (n: number) => String(n).padStart(2, '0');
    const ok = f.act === 'confirm';
    return {
      id: `EV-0${232 + feedback.length - 1 - i}`,
      taskId: f.task, taskTitle: f.title, live: true,
      time: `${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`,
      human: { verdict: ok ? '确认' : '驳回后修正', note: ok ? '会话内人工确认通过' : `驳回原因：${f.reason || '—'}` },
      metrics: { success: true, skillHit: 93, duration: '本会话', citations: '会话内采集' },
      aiCheck: { verdict: '通过', note: '本会话任务 · 尚未轮到抽检（观察期采样，异步旁路）' },
      status: '已归档',
      score: ok ? 92 : 76,
    };
  });
  const reports = [...liveReports, ...baseReports];

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (samp) setSamp(null);
      else if (sel) setSel(null);
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [sel, samp]);

  const decide = (p: Proposal, ok: boolean) => {
    setProposals((ps) => ps.map((x) => (x.id === p.id
      ? { ...x, status: ok ? '已生效' : '已驳回', ...(ok ? { version: 'v1.1' } : {}) }
      : x)));
    /* 生效联动：源报告的复核事项随提案处置而关闭（复核中 → 已归档 + 处置留痕） */
    const archived = ok && (baseReports.find((r) => r.id === p.reportId)?.status === '复核中');
    if (ok) setBaseReports((rs) => rs.map((r) => (r.id !== p.reportId ? r
      : { ...r, status: '已归档', aiCheck: r.status === '复核中' ? { ...r.aiCheck, note: `${r.aiCheck.note}（已处置：${p.id} 生效）` } : r.aiCheck })));
    /* DFE 漂移提案：批准 → 契约升版并解冻（DFE 页红点消失）；驳回 → 回到待处理 */
    if (p.id === 'PR-0088') localStorage.setItem('dfe.drift.v1', ok ? '2' : '1');
    toast(
      ok ? `提案 ${p.id} 已审批生效：${p.title}（回归通过后发布）${archived ? ` · 源报告 ${p.reportId} 已归档` : ''}`
        : `提案 ${p.id} 已驳回（留痕）`,
      ok ? 'success' : 'info',
    );
  };
  /* 查看 Skill：带 skill 深链定位高亮；轨迹固化类经一次性桥在 Skill 中心生成新卡 */
  const gotoSkills = (p: Proposal) => {
    if (p.type === 'newskill') {
      localStorage.setItem('skills.new.v1', JSON.stringify({ name: '重复报警研判 SOP', from: p.id }));
      window.location.hash = '#/skills?skill=sk-repeat-sop';
    } else {
      window.location.hash = p.skillId ? `#/skills?skill=${p.skillId}` : '#/skills';
    }
    setPage('skills');
  };
  const pending = proposals.filter((p) => p.status === '待审批');

  /* 黄金样本：停用/恢复（口径治理，不再参与回归） */
  const retireSample = (s: GoldenSample) => {
    const next = { ...s, retired: !s.retired };
    setSamples((xs) => xs.map((x) => (x.id === s.id ? next : x)));
    setSamp(next);
    toast(s.retired ? `样本 ${s.id} 已恢复参与回归` : `样本 ${s.id} 已停用（口径过时，不再参与回归）`, 'info');
  };
  const sampList = samples.filter((s) => (sampTab === 'all' ? true : sampTab === 'retired' ? s.retired : !s.retired && s.kind === sampTab));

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
          <span className="cnt">评测报告 {reports.length}{liveReports.length > 0 && `（含本会话 ${liveReports.length}）`} · 待审批提案 {pending.length}</span>
        </div>

        {/* 平台指标带（黄金样本库卡片可点开样本抽屉） */}
        <div className="ev-metrics">
          {METRICS.map((m) => (
            <div
              key={m.label}
              className="ev-metric"
              style={m.click ? { cursor: 'pointer' } : undefined}
              title={m.click ? '打开黄金样本库' : undefined}
              onClick={m.click ? () => setSamp(samples[0]) : undefined}
            >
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
            <span
              className="dfe-pipe-endpoint dst"
              title="打开黄金样本库"
              onClick={() => setSamp(samples[0])}
              style={{ animationDelay: `${PIPE_NODES.length * 90 + 120}ms`, cursor: 'pointer' }}
            >黄金样本库</span>
          </div>
          <div className="dfe-pipe-note">三层评测：人工反馈=真值 · 硬指标=程序校验（引用对库/SQL 可溯源）· AI 抽检=预警不入真值；优化由 AI 起草、民警审批、留痕可回滚</div>
        </div>

        {/* 真值层实时流入（天权确认/驳回跨页联动） */}
        <div className="ev-fb">
          <div className="ev-fb-cap">
            人工反馈 · 真值层 实时流入
            <span className="sub">来自天权助手「确认通过 / 驳回并说明原因」· 本会话 {feedback.length} 条</span>
          </div>
          {feedback.length === 0 ? (
            <div className="ev-fb-empty">暂无会话内反馈——在天权助手完成任务并点「确认通过 / 驳回并说明原因」，真值将实时流入此处（刷新页面可见）</div>
          ) : feedback.slice(0, 6).map((f) => (
            <div key={f.t} className={`ev-fb-row ${f.act}`}>
              <i className="dot" />
              <b>{f.title}</b>
              <span>{f.act === 'confirm'
                ? '确认通过 · 真值 +1 · 轨迹沉淀为黄金样本'
                : `驳回 · 原因：${f.reason || '—'} · 计入真值层`}</span>
              <em>{new Date(f.t).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</em>
            </div>
          ))}
        </div>

        {/* 评测报告：评测采集层的产物（每次任务一份），点击下钻三层明细 */}
        <div className="ev-reports-cap">
          评测报告 · 每次任务一份
          <span className="sub">点击卡片下钻三层评测明细 · 人工确认后的任务沉淀为黄金样本</span>
        </div>
        <div className="ev-grid">
          {reports.map((r) => {
            const task = TASKS_BASE.find((t) => t.id === r.taskId);
            return (
              <button key={r.id} className="ev-card" onClick={() => { setSel(r); setTab('detail'); }}>
                <div className="ev-c-top">
                  <span className="ev-c-ic"><FileCheck2 size={16} strokeWidth={1.9} /></span>
                  <span className="ev-c-name">
                    <b>{task?.title ?? r.taskTitle ?? r.taskId}</b>
                    <i>{r.id} · {r.time}</i>
                  </span>
                  {r.live
                    ? <span className="ev-bdg live">本会话</span>
                    : <span className={`ev-bdg ${r.status === '已归档' ? 'ok' : 'warn'}`}>{r.status}</span>}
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

        {/* 优化提案队列 */}
        <div className="ev-props">
          <div className="ev-props-cap">
            优化提案队列 · 待审批 {pending.length}
            <span className="sub">AI 起草 → 人工审批 → 升版回归 · 源自评测报告的信号聚合</span>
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
                        <button className="lnk" onClick={() => gotoSkills(p)}><Link2 size={10} />查看 Skill</button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ═══ 报告详情抽屉 ═══ */}
      <div className={`ev-mask${sel ? ' open' : ''}`} onClick={() => setSel(null)} />
      {sel && (
        <aside className={`ev-drawer${sel ? ' open' : ''}`}>
          <header className="ev-d-hd">
            <span className="ev-c-ic lg"><FileCheck2 size={22} strokeWidth={1.9} /></span>
            <div className="tt">
              <b>{TASKS_BASE.find((t) => t.id === sel.taskId)?.title ?? sel.taskTitle ?? sel.taskId}</b>
              <i><span className="mt">{`${sel.id} · ${sel.time} · 综合 ${sel.score} 分 · ${sel.status}`}</span></i>
            </div>
            <button className="ev-x" onClick={() => setSel(null)}><X size={15} /></button>
          </header>

          <nav className="ev-tabs">
            <button className={`ev-tab${tab === 'detail' ? ' on' : ''}`} onClick={() => setTab('detail')}>三层评测</button>
            <button className={`ev-tab${tab === 'proposals' ? ' on' : ''}`} onClick={() => setTab('proposals')}>
              关联提案（{proposals.filter((p) => p.reportId === sel.id).length}）
            </button>
            <button className={`ev-tab${tab === 'samples' ? ' on' : ''}`} onClick={() => setTab('samples')}>
              沉淀样本（{samples.filter((s) => s.from === sel.id).length}）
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
          ) : tab === 'proposals' ? (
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
          ) : (
            <div className="ev-d-bd">
              {samples.filter((s) => s.from === sel.id).map((s) => (
                <button key={s.id} className="ev-samp-row" onClick={() => setSamp(s)} title="打开黄金样本库查看详情">
                  <i className={`kb ${KIND_META[s.kind].cls}`}>{KIND_META[s.kind].label}</i>
                  <b>{s.id}</b>
                  <span>{s.q}</span>
                  <em>{s.checks.length} 校验点{s.retired ? ' · 已停用' : ''}</em>
                </button>
              ))}
              {samples.filter((s) => s.from === sel.id).length === 0 && (
                <div className="ev-none">该任务人工确认后将沉淀为黄金样本（演示数据未覆盖此报告）</div>
              )}
            </div>
          )}
        </aside>
      )}

      {/* ═══ 黄金样本库抽屉（指标卡 / 管线端点 / 报告沉淀样本 三入口） ═══ */}
      <div className={`ev-mask top${samp ? ' open' : ''}`} onClick={() => setSamp(null)} />
      <aside className={`ev-samp${samp ? ' open' : ''}`}>
        <header className="ev-samp-hd">
          <div className="tt">
            <b>黄金样本库 · {samples.filter((s) => !s.retired).length} 条有效 / 1,286 累计</b>
            <i>人工确认与修正沉淀 · 升版回归确定性比对 · 回归通过率 99.2%</i>
          </div>
          <button className="ev-x" onClick={() => setSamp(null)}><X size={15} /></button>
        </header>
        <div className="ev-samp-filters">
          {([['all', '全部'], ['confirm', '确认样本'], ['correct', '驳回修正'], ['schema', 'Schema 变更'], ['retired', '已停用']] as const).map(([k, l]) => (
            <button key={k} className={sampTab === k ? 'on' : ''} onClick={() => setSampTab(k)}>{l}</button>
          ))}
        </div>
        <div className="ev-samp-bd">
          <div className="ev-samp-list">
            {sampList.map((s) => (
              <button key={s.id} className={`${samp?.id === s.id ? 'on' : ''}${s.retired ? ' retired' : ''}`} onClick={() => setSamp(s)}>
                <b>{s.id}<i className={`kb ${KIND_META[s.kind].cls}`}>{KIND_META[s.kind].label}</i></b>
                <span>{s.q}</span>
                <em>{s.from} · {s.time}</em>
              </button>
            ))}
            {sampList.length === 0 && <div className="ev-samp-none">该类型暂无样本</div>}
          </div>
          <div className="ev-samp-detail">
            {samp ? (
              <>
                <h6>① 输入快照</h6>
                <p className="q">{samp.q}</p>
                {samp.dossier && <p className="dos">🗂 {samp.dossier}（存指纹不存全文）</p>}
                <h6>② 验收输出{samp.fix ? '（含人工修正）' : ''}</h6>
                <p className="q">{samp.out}</p>
                {samp.fix && (
                  <div className="ev-diff">
                    <span className="dl">{samp.fix.label}：{samp.fix.from}</span>
                    <span className="ins">{samp.fix.label}：{samp.fix.to} ← 民警修正</span>
                  </div>
                )}
                <h6>③ 校验点（回归判据 · 确定性比对，不靠模型打分）</h6>
                <ul className="ev-checks">{samp.checks.map((c) => <li key={c}>✓ {c}</li>)}</ul>
                <h6>④ 回归履历（每次升版重放）</h6>
                <div className="ev-hist">{samp.history.map((h) => <span key={h}>{h}</span>)}</div>
                {samp.born && <div className="ev-samp-born"><GitBranch size={11} />沉淀履历：{samp.born.replace(/^本样本参与催生/, '催生')}</div>}
                <div className="ev-samp-ops">
                  <button className={samp.retired ? '' : 'warn'} onClick={() => retireSample(samp)}>
                    {samp.retired ? '恢复参与回归' : '停用（口径过时）'}
                  </button>
                </div>
              </>
            ) : <div className="ev-samp-none">选择左侧样本查看详情</div>}
          </div>
        </div>
      </aside>
    </div>
  );
}
