import type { RunRecord, EvalRecord, KnowledgeDoc, TaskRecord } from '../types';
import { mulberry32, pick, range, pad } from './rng';

const rnd = mulberry32(668866);

/* ---------- 50 条 Agent 运行记录 ---------- */
const RUN_AGENTS = ['master', 'receive', 'case-material', 'video', 'data', 'law', 'report', 'fde', 'multimodal', 'case-link'];
const RUN_SKILLS = ['任务拆解', '警情文本解析', '案件时间线', '视频事件分析', '跨库联合查询', '法规检索', '综合研判报告', 'Schema 解析', '图片理解', '人员关系'];
const RUN_TASKS = ['海淀某警情综合分析', '近30天警情趋势分析', '某案件材料梳理', '视频事件分析', '执法规范查询', '案件综合报告生成', '跨库信息核查', '多模态材料研判'];
export const RUN_RECORDS: RunRecord[] = Array.from({ length: 50 }, (_, i) => {
  const status = rnd() > 0.92 ? '失败' : rnd() > 0.88 ? '重试' : '成功';
  const m = range(rnd, 0, 6);
  const s = range(rnd, 5, 58);
  return {
    id: `R${pad(9460 + i * 3, 5)}`,
    time: `2026-09-18 ${pad(range(rnd, 8, 17))}:${pad(range(rnd, 0, 59))}`,
    agentId: pick(rnd, RUN_AGENTS),
    task: pick(rnd, RUN_TASKS),
    skill: pick(rnd, RUN_SKILLS),
    duration: `${m}分${pad(s)}秒`,
    status: status as RunRecord['status'],
  };
});

/* ---------- 20 条评测记录 ---------- */
export const EVAL_RECORDS: EvalRecord[] = Array.from({ length: 20 }, (_, i) => {
  const completeness = range(rnd, 82, 100);
  const consistency = range(rnd, 80, 100);
  const citation = range(rnd, 84, 100);
  const skillExec = range(rnd, 86, 100);
  const overall = Math.round((completeness + consistency + citation + skillExec) / 4);
  return {
    id: `E${pad(1280 + i * 7, 5)}`,
    time: `2026-09-${pad(range(rnd, 10, 18))} ${pad(range(rnd, 9, 18))}:${pad(range(rnd, 0, 59))}`,
    agentId: pick(rnd, ['case-material', 'data', 'video', 'report', 'law']),
    taskType: pick(rnd, ['综合研判', '数据分析', '视频分析', '报告生成', '规范检索']),
    completeness,
    consistency,
    citation,
    skillExec,
    overall,
    conclusion: overall >= 95 ? '优秀' : overall >= 90 ? '良好' : overall >= 85 ? '合格' : '需改进',
  };
});

/* ---------- 知识库文档 ---------- */
export const KB_LIST = [
  { id: 'kb-law', name: '法律法规库', desc: '治安管理处罚法、刑法分则等常用法律条文（模拟）', docs: 1280, chunks: 48620, updated: '2026-09-15', color: 'from-amber-500 to-yellow-400', icon: 'scale' },
  { id: 'kb-spec', name: '业务规范库', desc: '接处警、案件办理等业务规范文件（模拟）', docs: 426, chunks: 15280, updated: '2026-09-12', color: 'from-blue-600 to-primary-500', icon: 'book' },
  { id: 'kb-guide', name: '内部操作指南库', desc: '系统操作与内部工作指引（模拟）', docs: 318, chunks: 9640, updated: '2026-09-08', color: 'from-emerald-600 to-teal-500', icon: 'compass' },
  { id: 'kb-case', name: '办案规范库', desc: '办案流程规范与典型案例（模拟）', docs: 512, chunks: 21340, updated: '2026-09-14', color: 'from-violet-600 to-purple-500', icon: 'folder' },
  { id: 'kb-doc', name: '文档知识库', desc: '历史案件材料与情况说明沉淀（模拟）', docs: 2684, chunks: 128600, updated: '2026-09-17', color: 'from-cyan-600 to-sky-500', icon: 'file' },
  { id: 'kb-tactic', name: '技战法库', desc: '侦查办案技战法与实战经验沉淀（模拟）', docs: 236, chunks: 7180, updated: '2026-09-06', color: 'from-slate-600 to-slate-400', icon: 'compass' },
  { id: 'kb-senti', name: '舆情要点库', desc: '热点舆情态势与处置要点摘要（模拟）', docs: 512, chunks: 14920, updated: '2026-09-18', color: 'from-rose-500 to-pink-400', icon: 'file' },
];

const KB_NAMES: Record<string, string> = Object.fromEntries(KB_LIST.map((k) => [k.id, k.name]));
const DOC_TITLES = [
  '治安管理处罚法（模拟版）第四十三条解释与适用', '接处警工作规范（修订版）', '邻里纠纷类警情处置指引',
  '电信网络诈骗止付操作流程', '案件材料归档与扫描规范', '视频调取与使用审批流程',
  '重大警情信息报送标准', '重复警情研判工作指引', '执法记录仪使用管理规定', '涉案财物管理规范',
];
export const KNOWLEDGE_DOCS: KnowledgeDoc[] = Array.from({ length: 40 }, (_, i) => ({
  id: `K${pad(3100 + i * 9, 5)}`,
  title: DOC_TITLES[i % DOC_TITLES.length],
  kb: KB_NAMES[pick(rnd, Object.keys(KB_NAMES))],
  type: pick(rnd, ['法律法规', '业务规范', '操作指南', '典型案例']),
  date: `2026-0${range(rnd, 6, 9)}-${pad(range(rnd, 1, 28))}`,
  chunks: range(rnd, 12, 86),
  status: rnd() > 0.1 ? '已入库' : '处理中',
}));

/* ---------- 任务列表（历史任务 + 5 个演示任务） ---------- */
export const TASKS_BASE: TaskRecord[] = [
  {
    id: 'task-demo1', title: '海淀某警情综合分析', desc: '分析警情目前掌握的所有信息，结合材料、视频和历史数据整理事件时间线，形成初步情况报告',
    creator: '张警官', master: 'master', agents: ['case-material', 'video', 'data', 'law', 'report'],
    status: 'running', createdAt: '2026-09-18 09:32', duration: '进行中', result: '多智能体并行分析中',
    progress: 0, phase: '待启动', favorite: true, demo: true, tag: '案件综合研判',
  },
  {
    id: 'task-demo2', title: '近30天警情趋势分析', desc: '统计最近30天全市警情趋势，输出趋势变化与异常波动的分析报告',
    creator: '张警官', master: 'master', agents: ['data', 'report'],
    status: 'done', createdAt: '2026-09-18 08:47', duration: '1分52秒', result: '已生成趋势分析报告',
    progress: 100, phase: '已完成', favorite: true, demo: true, tag: '数据分析',
  },
  {
    id: 'task-demo3', title: '视频事件分析', desc: '分析某点位3段监控视频，识别人员聚集、快速移动等事件并生成时间轴',
    creator: '张警官', master: 'master', agents: ['video', 'multimodal', 'data'],
    status: 'done', createdAt: '2026-09-17 16:20', duration: '3分05秒', result: '已生成视频事件时间轴',
    progress: 100, phase: '已完成', favorite: false, demo: true, tag: '视频分析',
  },
  {
    id: 'task-demo4', title: '跨数据库信息查询', desc: '基于统一数据空间，跨警情库/案件库/车辆库/人员库关联查询某事件相关信息',
    creator: '张警官', master: 'master', agents: ['fde', 'data'],
    status: 'done', createdAt: '2026-09-17 14:02', duration: '2分38秒', result: '返回跨库关联结果 12 条',
    progress: 100, phase: '已完成', favorite: true, demo: true, tag: 'DFE 数据融合',
  },
  {
    id: 'task-demo5', title: '开发新的公安智能体', desc: '创建一个重复警情分析 Agent，识别同一主体或地点的重复报警并生成专项报告',
    creator: '张警官', master: 'master', agents: ['zcode'],
    status: 'done', createdAt: '2026-09-17 10:15', duration: '6分12秒', result: '已创建并发布「重复警情分析助手」',
    progress: 100, phase: '已完成', favorite: false, demo: true, tag: 'Zcode 研发',
  },
  {
    id: 'task-kbqa', title: '知识库智能问答', desc: '寻衅滋事行为在治安管理处罚法中的处罚规定与适用情形，结合知识库检索依据条款并给出处置建议',
    creator: '张警官', master: 'master', agents: ['law'],
    status: 'done', createdAt: '2026-09-18 10:02', duration: '22秒', result: '返回第 26 条及关联规范 + 处置建议',
    progress: 100, phase: '已完成', favorite: false, tag: '知识检索', demo: true,
  },
  {
    id: 'task-011', title: '某盗窃案材料梳理', desc: '梳理 A20261206 盗窃案全部 18 份材料，抽取人物关系与时间线',
    creator: '李警官', master: 'master', agents: ['case-material', 'case-link'],
    status: 'done', createdAt: '2026-09-17 09:40', duration: '2分44秒', result: '已生成案件时间线与人物关系',
    progress: 100, phase: '已完成', favorite: false, tag: '案件分析',
  },
  {
    id: 'task-012', title: '执法规范查询', desc: '查询噪声扰序类警情处置的依据条款与操作流程',
    creator: '王警官', master: 'master', agents: ['law'],
    status: 'done', createdAt: '2026-09-16 15:21', duration: '28秒', result: '返回 6 条规范条目及出处',
    progress: 100, phase: '已完成', favorite: false, tag: '知识检索',
  },
  {
    id: 'task-013', title: '案件综合报告生成', desc: '汇总 A20261133 案全部研判结果，生成综合研判报告初稿',
    creator: '李警官', master: 'master', agents: ['report', 'case-material', 'data'],
    status: 'done', createdAt: '2026-09-16 11:05', duration: '2分03秒', result: '已生成报告初稿并通过校验',
    progress: 100, phase: '已完成', favorite: true, tag: '报告生成',
  },
  {
    id: 'task-014', title: '开发警情统计接口', desc: '为业务系统开发近30天警情统计 RESTful 接口',
    creator: '刘工（研发）', master: 'master', agents: ['zcode'],
    status: 'done', createdAt: '2026-09-15 17:48', duration: '5分36秒', result: '接口代码+测试+文档已交付',
    progress: 100, phase: '已完成', favorite: false, tag: 'Zcode 研发',
  },
  {
    id: 'task-015', title: '某辖区重复来电研判', desc: '分析某小区近7天重复报警情况，评估纠纷升级风险',
    creator: '张警官', master: 'master', agents: ['data', 'case-link', 'report'],
    status: 'confirm', createdAt: '2026-09-18 08:12', duration: '2分26秒', result: '待人工确认研判结论',
    progress: 96, phase: '等待人工确认', favorite: false, tag: '数据研判',
  },
  {
    id: 'task-016', title: '多模态材料联合分析', desc: '对某事件的照片、录音与视频材料进行联合分析',
    creator: '陈警官', master: 'master', agents: ['multimodal', 'case-material', 'report'],
    status: 'running', createdAt: '2026-09-18 09:21', duration: '进行中', result: '多模态对齐分析中',
    progress: 54, phase: '多模态联合分析', favorite: false, tag: '多模态',
  },
  {
    id: 'task-017', title: '诈骗手法聚类分析', desc: '对近90天电信诈骗警情文本进行手法聚类',
    creator: '赵警官', master: 'master', agents: ['data', 'case-link'],
    status: 'waiting', createdAt: '2026-09-18 09:40', duration: '-', result: '排队等待执行',
    progress: 0, phase: '等待调度', favorite: false, tag: '数据分析',
  },
];

/* ---------- 通知 ---------- */
export const NOTIFICATIONS_BASE = [
  { id: 'n1', title: '任务「某辖区重复来电研判」等待人工确认', detail: '数据研判 Agent 已完成分析，结论需要您确认', time: '09:36', read: false, type: 'confirm' as const },
  { id: 'n2', title: '「重复警情分析助手」已发布', detail: '由 Zcode 智能研发助手生成并发布至智能体广场', time: '09:18', read: false, type: 'publish' as const },
  { id: 'n3', title: '案件材料分析助手 V2.0 上线', detail: '新增材料关联与矛盾信息发现 Skill，成功率 96.1%', time: '08:50', read: false, type: 'system' as const },
  { id: 'n4', title: '视频事件分析任务完成', detail: '任务「视频事件分析」已生成事件时间轴', time: '昨天 16:23', read: true, type: 'task' as const },
  { id: 'n5', title: 'DFE 统一数据空间更新', detail: '新增历史事件库 2 张表的本体映射', time: '昨天 14:10', read: true, type: 'system' as const },
];
