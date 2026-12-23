import type { CardSpec, FlowEdgeDef, FlowNodeDef, ScriptMsg, TaskRecord, TaskScript } from '../types';
import { ALERT_TREND_30D } from '../data/policeRecords';

type Msg = Omit<ScriptMsg, 'id'>;

/* ================= Agent 能力标签与拆解步骤映射 ================= */
const AGENT_NEED: Record<string, string> = {
  'case-material': '案件材料', video: '视频', data: '数据研判', law: '法规', report: '报告',
  multimodal: '多模态', 'case-link': '关联分析', dfe: '数据融合', zcode: '智能研发',
  receive: '接处警', knowledge: '知识管理', evaluate: '评测', ops: '运营',
};
const AGENT_STEP: Record<string, string> = {
  'case-material': '阅读案件相关材料', video: '分析相关视频', data: '查询历史关联数据',
  law: '查询相关业务规范', report: '综合生成情况报告', multimodal: '多模态材料联合分析',
  'case-link': '关联分析并构建关系图谱', dfe: '基于统一数据空间的跨库查询',
  zcode: '生成代码与智能体定义', receive: '警情信息结构化',
};
const AGENT_LABEL: Record<string, string> = {
  'case-material': '案件材料 Agent', video: '视频分析 Agent', data: '数据研判 Agent', law: '法规知识 Agent',
  report: '报告生成 Agent', multimodal: '多模态 Agent', 'case-link': '案件关联 Agent', dfe: '数据融合 Agent',
  zcode: 'Zcode 研发 Agent', receive: '接处警 Agent',
};

/* ================= 专业智能体执行片段 ================= */
interface Segment {
  start: Msg[];
  result: Msg[];
  dbs: string[];
  docs: number;
  videos: number;
}

const SEGMENTS: Record<string, Segment> = {
  'case-material': {
    start: [
      {
        from: 'agent', agentId: 'case-material', delay: 1100,
        text: '已收到任务，我将调用【案件材料解析 Skill】读取相关材料。',
        cards: [
          {
            kind: 'skill', title: '案件材料解析 Skill', agentId: 'case-material', skillId: 'sk-case-timeline',
            inputs: ['12 份相关材料'], pipeline: ['文档读取', 'OCR 识别', '实体抽取', '时间信息抽取', '事件结构化'],
            resultStats: [
              { label: '读取文件', value: '12' }, { label: '识别关键人物', value: '4' }, { label: '识别地点', value: '3' },
              { label: '关键时间节点', value: '5' }, { label: '待核验信息', value: '2' }, { label: '抽取事件', value: '7' },
            ],
            resultButton: '查看分析结果', stepMs: 620,
          } as CardSpec,
        ],
      },
    ],
    result: [
      {
        from: 'agent', agentId: 'case-material', delay: 4200,
        text: '材料分析完成：共读取 12 份材料（笔录 6 份、情况说明 3 份、其他 3 份），识别出 4 名关键人物、3 处地点、5 个关键时间节点。其中 2 处时间表述存在出入，已标记待核验。',
      },
    ],
    dbs: ['文档库'],
    docs: 12,
    videos: 0,
  },
  video: {
    start: [
      {
        from: 'agent', agentId: 'video', delay: 1000,
        text: '开始分析相关视频资料（共 3 段监控视频）。',
        cards: [
          {
            kind: 'skill', title: '视频事件分析 Skill', agentId: 'video', skillId: 'sk-v-timeline',
            inputs: ['3 段监控视频'], pipeline: ['视频抽帧', '关键帧分析', '事件检测', '时间轴生成', '结果结构化'],
            stepMs: 600,
          } as CardSpec,
        ],
      },
    ],
    result: [
      {
        from: 'agent', agentId: 'video', delay: 3600,
        text: '视频分析完成，已生成统一事件时间轴（演示数据，仅作事件发现，不构成对个人的认定）：',
        cards: [
          {
            kind: 'timeline', title: '视频事件时间轴（第 2 段 00:00-02:30）',
            events: [
              { time: '00:12', label: '目标人员进入画面' },
              { time: '00:48', label: '发生人员聚集（约 5-6 人）', highlight: true },
              { time: '01:32', label: '出现快速移动 / 肢体接触', highlight: true },
              { time: '02:11', label: '相关人员陆续离开区域' },
            ],
          } as CardSpec,
        ],
      },
    ],
    dbs: ['视频库'],
    docs: 0,
    videos: 3,
  },
  data: {
    start: [
      {
        from: 'agent', agentId: 'data', delay: 1000,
        text: '正在通过【跨库数据查询 Skill】检索历史关联数据。',
        cards: [
          {
            kind: 'dataQuery', title: '跨库数据查询 Skill', agentId: 'data',
            databases: ['警情库', '案件库', '车辆库', '人员库', '历史事件库'],
            sql: 'SELECT e.event_id, e.event_time, e.event_location, h.conclusion\nFROM unified_space.police_event e\nLEFT JOIN history_event h ON e.location_key = h.location_key\nWHERE e.location_key = \'HD-ZGC-017\' AND e.event_time > NOW() - INTERVAL 180 DAY\nORDER BY e.event_time DESC;',
            resultNote: '发现 4 条可能相关历史记录',
            relation: {
              center: '当前警情 JQ2026842137 关联关系',
              items: [
                { name: '历史纠纷警情 ×2', rel: '同一地点 · 近90天' },
                { name: '历史事件记录 ×1', rel: '同一主体' },
                { name: '车辆过车记录 ×1', rel: '涉案车辆（演示号段）' },
              ],
            },
            stepMs: 560,
          } as CardSpec,
        ],
      },
    ],
    result: [
      {
        from: 'agent', agentId: 'data', delay: 3800,
        text: '数据研判完成：该地点近 90 天共关联 2 起同类纠纷警情（均已处置完毕），涉及同一主体；另发现 1 条涉案车辆过车记录可供参考。全部结果已附数据来源与查询语句。',
      },
    ],
    dbs: ['警情库', '案件库', '车辆库', '人员库', '历史事件库'],
    docs: 0,
    videos: 0,
  },
  law: {
    start: [
      {
        from: 'agent', agentId: 'law', delay: 1000,
        text: '正在检索相关法律法规与业务规范。',
        cards: [
          {
            kind: 'skill', title: '法规知识检索 Skill', agentId: 'law', skillId: 'sk-law-search',
            inputs: ['扰序处置', '伤害类警情', '视频调取规范'], pipeline: ['语义向量化', '知识库检索', '重排序', '条款适配', '引用生成'],
            stepMs: 520,
          } as CardSpec,
        ],
      },
    ],
    result: [
      {
        from: 'agent', agentId: 'law', delay: 3400,
        text: '共命中 6 条相关法规与业务规范，已按相关度排序并生成引用：',
        cards: [
          {
            kind: 'citation', title: '相关法规与业务规范（模拟）',
            items: [
              { name: '治安管理处罚法（模拟版）第二十六条', scope: '扰乱公共秩序行为处置', source: '法律法规库', date: '2026-03-01' },
              { name: '治安管理处罚法（模拟版）第四十三条', scope: '殴打他人 / 故意伤害', source: '法律法规库', date: '2026-03-01' },
              { name: '接处警工作规范（修订版）第 12 条', scope: '现场处置与先期调查流程', source: '业务规范库', date: '2026-06-15' },
              { name: '警情分级处置指引 第 8 条', scope: '较大警情上报要求', source: '业务规范库', date: '2026-05-20' },
              { name: '视频资料调取与固定规范', scope: '视频证据提取与封存', source: '操作指南库', date: '2026-04-11' },
              { name: '重大警情信息报送标准', scope: '报送时限与格式', source: '业务规范库', date: '2026-07-02' },
            ],
          } as CardSpec,
        ],
      },
    ],
    dbs: ['法规库'],
    docs: 0,
    videos: 0,
  },
  multimodal: {
    start: [
      {
        from: 'agent', agentId: 'multimodal', delay: 1000,
        text: '开始多模态材料联合分析（照片 5 张 / 录音 2 段 / 视频 3 段）。',
        cards: [
          {
            kind: 'skill', title: '多模态联合分析 Skill', agentId: 'multimodal', skillId: 'sk-av-analysis',
            inputs: ['现场照片 5 张', '录音 2 段', '视频 3 段'], pipeline: ['图片理解', 'ASR 转写', '视频抽帧', '时间轴对齐', '信息融合'],
            resultStats: [
              { label: '照片标签', value: '23' }, { label: '转写文本', value: '2,460 字' },
              { label: '视频事件', value: '4' }, { label: '对齐时间点', value: '6' },
            ],
            stepMs: 600,
          } as CardSpec,
        ],
      },
    ],
    result: [
      {
        from: 'agent', agentId: 'multimodal', delay: 3900,
        text: '多模态分析完成：录音与视频时间轴已对齐，第 2 段录音中「争执内容」与视频 01:32 事件在时间上吻合，可作为相互印证的参考线索（演示数据）。',
      },
    ],
    dbs: ['音频库', '视频库'],
    docs: 5,
    videos: 3,
  },
  'case-link': {
    start: [
      {
        from: 'agent', agentId: 'case-link', delay: 1000,
        text: '正在构建"人—车—案—地"关系图谱。',
        cards: [
          {
            kind: 'skill', title: '案件关系图谱 Skill', agentId: 'case-link', skillId: 'sk-graph',
            inputs: ['人员 4 名', '车辆 1 辆', '警情 3 条'], pipeline: ['实体归一', '关系推断', '图谱构建', '社区发现'],
            stepMs: 620,
          } as CardSpec,
        ],
      },
    ],
    result: [
      {
        from: 'agent', agentId: 'case-link', delay: 3300,
        text: '关系图谱构建完成：共 11 个节点、14 条关系边。发现 1 个重点关注子群——2 名人员在 2 起历史警情中多次共同出现，建议纳入研判参考（演示数据）。',
      },
    ],
    dbs: ['人员库', '案件库'],
    docs: 0,
    videos: 0,
  },
  dfe: {
    start: [
      {
        from: 'agent', agentId: 'dfe', delay: 1000,
        text: '正在通过 DFE 统一数据空间执行跨库语义查询（先理解数据，再查询数据）。',
        cards: [
          {
            kind: 'skill', title: 'DFE 数据融合查询 Skill', agentId: 'dfe', skillId: 'sk-cross-db',
            inputs: ['警情库.police_event', '车辆库.vehicle_pass_record', '人员库.person_relation'],
            pipeline: ['Schema 解析', '字段语义理解', '实体抽象', '本体映射', '跨库关联查询'],
            stepMs: 600,
          } as CardSpec,
        ],
      },
    ],
    result: [
      {
        from: 'agent', agentId: 'dfe', delay: 3900,
        text: '跨库关联查询完成，共命中 12 条关联记录（展示前 5 条）：',
        cards: [
          {
            kind: 'dataQuery', title: '跨库关联结果', agentId: 'dfe',
            databases: ['警情库', '车辆库', '人员库'], resultNote: '跨库命中 12 条关联记录',
            table: {
              headers: ['警情编号', '时间', '地点', '关联类型', '关联对象'],
              rows: [
                ['JQ2026842137', '09-18 09:05', '中关村大街', '当前警情', '张某某（演示）'],
                ['JQ2026811196', '09-02 21:40', '中关村大街', '历史警情·同地点', '张某某（演示）'],
                ['JQ2026788032', '08-21 20:15', '中关村大街', '历史警情·同地点', '李某某（演示）'],
                ['V·京A·52381(演示)', '09-18 08:52', '中关村大街卡口', '过车记录', '王某某（演示）'],
                ['P20263107', '-', '人员库', '人员关系', '张某某—李某某 同住'],
              ],
            },
            stepMs: 520,
          } as CardSpec,
        ],
      },
    ],
    dbs: ['警情库', '车辆库', '人员库'],
    docs: 0,
    videos: 0,
  },
  receive: {
    start: [
      {
        from: 'agent', agentId: 'receive', delay: 1000,
        text: '已收到警情文本，正在进行结构化解析。',
        cards: [
          {
            kind: 'skill', title: '警情结构化 Skill', agentId: 'receive', skillId: 'sk-alert-struct',
            inputs: ['接警文本 ×1'], pipeline: ['文本清洗', '要素抽取', '自动分类', '规范匹配', '结构化输出'],
            resultStats: [
              { label: '关键要素', value: '7 项' }, { label: '匹配规范', value: '2 条' },
              { label: '置信度', value: '96%' }, { label: '建议等级', value: '一般' },
            ],
            stepMs: 520,
          } as CardSpec,
        ],
      },
    ],
    result: [
      {
        from: 'agent', agentId: 'receive', delay: 3300,
        text: '警情结构化完成：类别=邻里纠纷（置信度 96%），等级建议=一般，已匹配 2 条处置规范，结构化记录已生成待人工确认入库。',
      },
    ],
    dbs: ['警情库'],
    docs: 1,
    videos: 0,
  },
};

/* ================= 执行图构建 ================= */
function buildFlow(agentIds: string[], hasReport: boolean) {
  const nodes: FlowNodeDef[] = [
    { id: 'n-user', label: '用户任务', sub: '张警官', x: 0, y: 0, kind: 'user' },
    { id: 'n-master', label: '公安总控 Agent', sub: '理解 / 拆解 / 调度', x: 0, y: 130, kind: 'master' },
    { id: 'n-decompose', label: '任务拆解', sub: `${agentIds.length + 2} 个子任务`, x: 0, y: 260, kind: 'phase' },
  ];
  const edges: FlowEdgeDef[] = [
    { source: 'n-user', target: 'n-master' },
    { source: 'n-master', target: 'n-decompose' },
  ];
  const n = agentIds.length;
  agentIds.forEach((a, i) => {
    const x = (i - (n - 1) / 2) * 168;
    nodes.push({ id: `n-${a}`, label: AGENT_LABEL[a] ?? a, x, y: 410, kind: 'agent' });
    edges.push({ source: 'n-decompose', target: `n-${a}` });
    edges.push({ source: `n-${a}`, target: 'n-verify' });
  });
  nodes.push({ id: 'n-verify', label: '结果验证', sub: '一致性核验', x: 0, y: 560, kind: 'phase' });
  if (hasReport) {
    nodes.push({ id: 'n-report', label: '报告生成 Agent', sub: '结果汇总成文', x: 0, y: 690, kind: 'report' });
    edges.push({ source: 'n-verify', target: 'n-report' }, { source: 'n-report', target: 'n-summary' });
  } else {
    edges.push({ source: 'n-verify', target: 'n-summary' });
  }
  nodes.push({ id: 'n-summary', label: '总控 Agent 汇总', sub: '任务档案沉淀', x: 0, y: hasReport ? 820 : 690, kind: 'master' });
  nodes.push({ id: 'n-confirm', label: '人工确认', sub: '确认后归档', x: 0, y: hasReport ? 950 : 820, kind: 'confirm' });
  edges.push({ source: 'n-summary', target: 'n-confirm' });
  return { nodes, edges };
}

/* ================= 通用脚本构建器 ================= */
export interface BuildOpts {
  taskId: string;
  userPrompt: string;
  agentIds: string[];
  title?: string;
  durationOverride?: string;
  sqlOverride?: string;
}

export function buildScript(opts: BuildOpts): TaskScript {
  const ids = opts.agentIds.filter((a) => SEGMENTS[a]);
  /* report 段不在 SEGMENTS（走下方专设的报告汇总分支），按原始入参判断，
     修复：此前 filter 掉 report 导致 hasReport 恒 false，报告生成段从未执行 */
  const hasReport = opts.agentIds.includes('report');
  const workers = ids.filter((a) => a !== 'report');
  const steps = ['获取警情基础信息', ...workers.map((a) => AGENT_STEP[a] ?? '专项分析'), ...(hasReport ? [] : ['形成任务结论'])];
  const totalSteps = steps.length;

  const msgs: Msg[] = [];
  const flow = buildFlow(ids, hasReport);

  /* —— 用户 & 总控 —— */
  msgs.push({ from: 'user', delay: 600, text: opts.userPrompt, progress: 2, phase: '任务创建', nodeStatus: { 'n-user': 'done', 'n-master': 'running' } });
  msgs.push({
    from: 'agent', agentId: 'master', delay: 1300,
    text: '收到任务，我将首先对任务进行拆解，并组织相关专业智能体协同处理。',
    progress: 6, phase: '任务理解',
  });
  msgs.push({
    from: 'agent', agentId: 'master', delay: 1500,
    text: '任务拆解完成，共分解为以下子任务：',
    cards: [{ kind: 'decompose', title: '任务拆解完成', steps }],
    progress: 12, phase: '任务拆解', nodeStatus: { 'n-decompose': 'running' }, decomposeStep: 0,
  });
  msgs.push({
    from: 'agent', agentId: 'master', delay: 1600,
    text: `本次任务需要${workers.map((a) => AGENT_NEED[a] ?? '专业').join('、')}${hasReport ? '和报告' : ''}能力，正在组建临时智能体工作组。`,
    progress: 16, phase: '组建工作组',
  });
  workers.forEach((a) => {
    msgs.push({ from: 'system', systemIcon: 'join', delay: 600, text: `${AGENT_LABEL[a] ?? a} 已加入群聊`, progress: 18 });
  });

  /* —— 并行执行：先集中发出各 Agent 的启动消息，再回收结果（模拟并行） —— */
  const segs = workers.map((a) => SEGMENTS[a]);
  let p = 22;
  const progStart = 22;
  const progSpan = 56;
  const milestones = workers.length * 2 + (hasReport ? 2 : 1);
  let mi = 0;
  const nextP = () => Math.round(progStart + (progSpan * ++mi) / milestones);

  workers.forEach((a, i) => {
    const seg = SEGMENTS[a];
    seg.start.forEach((m) => {
      msgs.push({
        ...m,
        delay: i === 0 ? 1200 : 800,
        progress: nextP(),
        phase: '多智能体并行分析',
        nodeStatus: { [`n-${a}`]: 'running', 'n-decompose': 'done' },
        decomposeStep: i + 1,
        taskStats: { total: totalSteps, done: 0, running: workers.length, waiting: 1 },
      });
    });
  });
  workers.forEach((a, i) => {
    const seg = SEGMENTS[a];
    seg.result.forEach((m) => {
      msgs.push({
        ...m,
        progress: nextP(),
        nodeStatus: { [`n-${a}`]: 'done', ...(i === 0 ? { 'n-verify': 'running' } : {}) },
        taskStats: { total: totalSteps, done: i + 1, running: workers.length - i - 1, waiting: 1 },
      });
    });
  });

  /* —— 汇总与报告 —— */
  if (hasReport) {
    msgs.push({
      from: 'agent', agentId: 'master', delay: 1500,
      text: '主要子任务已完成，各智能体结果一致性核验通过，正在组织报告生成智能体进行结果汇总。',
      progress: nextP(), phase: '结果汇总', nodeStatus: { 'n-verify': 'done', 'n-report': 'running' },
      taskStats: { total: totalSteps, done: workers.length, running: 1, waiting: 0 },
    });
    msgs.push({
      from: 'agent', agentId: 'report', delay: 1300,
      text: '收到。正在汇总各专业智能体的分析结果，生成初步情况报告。',
      cards: [
        {
          kind: 'reportGen', title: '综合报告生成 Skill',
          inputs: ['警情信息', '案件材料', '视频分析结果', '数据研判结果', '法规检索结果'],
          sections: ['事件概要', '关键时间线', '材料摘要', '数据关联情况', '需人工核验内容', '初步情况报告'],
          stepMs: 460,
        } as CardSpec,
      ],
    });
    msgs.push({
      from: 'agent', agentId: 'report', delay: 3400,
      text: '报告初稿已生成：共 6 个章节，关键事实均已附来源引用，需人工核验内容已单独列出。',
      nodeStatus: { 'n-report': 'done', 'n-summary': 'running' },
    });
  } else {
    msgs.push({
      from: 'agent', agentId: 'master', delay: 1500,
      text: '各子任务已完成并通过一致性核验，正在汇总最终结果。',
      progress: nextP(), phase: '结果汇总', nodeStatus: { 'n-verify': 'done', 'n-summary': 'running' },
      taskStats: { total: totalSteps, done: totalSteps, running: 0, waiting: 0 },
    });
  }

  /* —— 最终卡片 —— */
  const dbs = new Set<string>();
  let docs = 0;
  let videos = 0;
  workers.forEach((a) => {
    SEGMENTS[a].dbs.forEach((d) => dbs.add(d));
    docs += SEGMENTS[a].docs;
    videos += SEGMENTS[a].videos;
  });
  if (hasReport) dbs.add('文档库');
  const skillCount =
    msgs.reduce((acc, m) => acc + (m.cards?.filter((c) => ['skill', 'dataQuery', 'reportGen', 'chart'].includes(c.kind)).length ?? 0), 0) + 2;
  const duration = opts.durationOverride ?? `2分${String(18 + workers.length * 3).padStart(2, '0')}秒`;

  msgs.push({
    from: 'agent', agentId: 'master', delay: 1500,
    text: '本次任务已完成。',
    cards: [
      {
        kind: 'final', duration, agentCount: workers.length, skillCount,
        dataSourceCount: dbs.size, docCount: docs, videoCount: videos,
      } as CardSpec,
    ],
    progress: 100, phase: '任务完成', nodeStatus: { 'n-summary': 'done', 'n-confirm': 'confirm' },
    taskStats: { total: totalSteps, done: totalSteps, running: 0, waiting: 0 },
  });
  msgs.push({
    from: 'agent', agentId: 'master', delay: 900,
    text: '',
    cards: [{ kind: 'confirm', text: '本任务涉及结论性内容，需要人工确认后归档。确认后执行轨迹与结果将沉淀至知识库，用于持续进化。', note: '人工确认节点由「人工确认 Skill」自动识别触发' } as CardSpec],
    phase: '等待人工确认', waitForConfirm: true,
  });

  const script: TaskScript = {
    taskId: opts.taskId,
    userPrompt: opts.userPrompt,
    members: ['master', ...workers],
    msgs: msgs.map((m, i) => ({ ...m, id: `${opts.taskId}-m${i}` })),
    flow,
    finalStats: { duration, agentCount: workers.length, skillCount, dataSourceCount: dbs.size, docCount: docs, videoCount: videos },
  };
  return script;
}

/* ================= Demo 2：警情趋势分析（自定义数据片段） ================= */
function buildDemo2(): TaskScript {
  const s = buildScript({
    taskId: 'task-demo2',
    userPrompt: '帮我统计最近30天全市警情趋势，重点分析变化情况与异常波动，并生成数据分析报告。',
    agentIds: ['data', 'report'],
    durationOverride: '1分52秒',
  });
  /* 替换数据研判 Agent 的执行片段为趋势分析版本 */
  const dataStart = s.msgs.find((m) => m.agentId === 'data' && m.cards?.some((c) => c.kind === 'dataQuery'))!;
  dataStart.text = '正在执行：自然语言转查询 → 警情库统计 → 趋势分析 → 图表生成。';
  dataStart.cards = [
    {
      kind: 'skill', title: '自然语言转查询 Skill', agentId: 'data', skillId: 'sk-nl2sql',
      inputs: ['最近30天全市警情趋势'],
      pipeline: ['问题理解', '库表定位', '语义映射', 'SQL 构造', '语法校验'],
      stepMs: 520,
    } as CardSpec,
  ];
  /* 在 data 的结果位置注入查询卡 + 图表卡 */
  const resultIdx = s.msgs.findIndex((m) => m.agentId === 'data' && !m.cards?.length);
  const resultMsg = s.msgs[resultIdx];
  resultMsg.text = '查询执行完成，返回 30 天 × 3 项指标的聚合结果（90 条，演示数据）：';
  resultMsg.cards = [
    {
      kind: 'dataQuery', title: '警情趋势统计查询', agentId: 'data',
      databases: ['警情库'],
      sql: "SELECT DATE(event_time) AS day,\n       COUNT(*)            AS total,\n       SUM(type='纠纷类')  AS dispute,\n       SUM(type='侵财类')  AS property\nFROM unified_space.police_event\nWHERE event_time >= CURRENT_DATE - INTERVAL 30 DAY\nGROUP BY day ORDER BY day;",
      resultNote: '返回 30 天聚合记录 · 涉及 1,842 条警情（演示）',
      stepMs: 560,
    } as CardSpec,
  ];
  s.msgs.splice(resultIdx + 1, 0, {
    id: 'task-demo2-chart',
    from: 'agent',
    agentId: 'data',
    delay: 3400,
    text: '趋势分析与图表生成完成：',
    cards: [
      {
        kind: 'chart', title: '近 30 天警情趋势', chartType: 'line', xKey: 'day', yName: '警情量',
        data: ALERT_TREND_30D,
        note: '总体稳中有升（+9.4%）；9 月 10 日出现异常峰值（环比 +42%），主要由纠纷类警情贡献；侵财类呈缓慢下降趋势。建议关注峰值日关联区域。',
        source: '警情库（演示数据）',
      } as CardSpec,
    ],
    progress: 58,
    nodeStatus: { 'n-data': 'done', 'n-verify': 'running' },
    taskStats: { total: 6, done: 3, running: 0, waiting: 1 },
  });
  return s;
}

/* ================= Demo 4：跨数据库信息查询（DFE 专场） ================= */
function buildDemo4(): TaskScript {
  const s = buildScript({
    taskId: 'task-demo4',
    userPrompt: '围绕中关村大街近期纠纷警情，跨警情库、车辆库、人员库做一次关联查询，返回可溯源的关联结果。',
    agentIds: ['dfe', 'data'],
    durationOverride: '2分38秒',
  });
  /* 追加总控对 DFE 的说明 */
  const joinIdx = s.msgs.findIndex((m) => m.from === 'system' && (m.text ?? '').includes('数据融合'));
  s.msgs.splice(joinIdx + 1, 0, {
    id: 'task-demo4-dfe-intro',
    from: 'agent',
    agentId: 'master',
    delay: 900,
    text: '本任务将突出 DFE 能力：先由数据融合 Agent 理解库表结构与字段语义，再由数据研判 Agent 基于统一数据空间执行查询，全部结果可溯源。',
    progress: 20,
    phase: '组建工作组',
  });
  return s;
}

/* ================= Demo 5：Zcode 创建新智能体 ================= */
function buildDemo5(): TaskScript {
  const taskId = 'task-demo5';
  const msgs: Msg[] = [
    { from: 'user', delay: 600, text: '帮我创建一个新的重复警情分析 Agent：能识别同一主体或同一地点的重复报警，自动聚合成警情簇，并生成专项分析报告。', progress: 2, phase: '任务创建', nodeStatus: { 'n-user': 'done', 'n-master': 'running' } },
    { from: 'agent', agentId: 'master', delay: 1300, text: '收到任务。该任务属于智能体开发需求，我将邀请公安研发助手 Zcode 全程处理，我负责过程监督与发布审核。', progress: 8, phase: '任务理解' },
    { from: 'system', systemIcon: 'join', delay: 700, text: '公安研发助手 Zcode 已加入群聊', progress: 10 },
    { from: 'agent', agentId: 'zcode', delay: 1200, text: '收到任务。我将调用【Agent 开发 Skill】，按平台规范生成完整智能体定义（提示词 / Skill / 工具 / UI / Mock 数据）。', progress: 14, phase: '智能体开发', nodeStatus: { 'n-zcode': 'running', 'n-decompose': 'done' }, decomposeStep: 1, taskStats: { total: 4, done: 0, running: 1, waiting: 0 } },
    {
      from: 'agent', agentId: 'zcode', delay: 1300, text: '',
      cards: [
        {
          kind: 'skill', title: 'Agent 开发 Skill', agentId: 'zcode', skillId: 'sk-agent-dev',
          inputs: ['重复警情分析需求'],
          pipeline: ['需求理解', '提示词工程', 'Skill 编排', '工具配置', 'UI 配置', 'Mock 数据', '联调验证'],
          stepMs: 540,
        } as CardSpec,
      ],
      progress: 24,
    },
    {
      from: 'agent', agentId: 'zcode', delay: 4300, text: '智能体定义已生成，请审核：',
      cards: [
        {
          kind: 'agentDef', name: '重复警情分析助手', desc: '识别同一主体/地点的重复报警并聚合成簇，输出专项报告',
          items: [
            { label: 'System Prompt', value: '你是重复警情分析专家。输入警情列表时，按主体/地点/时间窗口计算相似度，聚类为警情簇；输出簇编号、涉及警情、重复模式与升级风险提示，全部结论附数据来源。禁止输出真实个人信息。（共 1,286 字，摘要）' },
            { label: 'Skill 配置', value: '重复警情识别 · 历史警情查询 · 重复警情专项报告' },
            { label: '工具配置', value: 'Database Query · Report Generator' },
            { label: '模型绑定', value: 'GLM-5.3' },
            { label: 'UI 配置', value: '警情簇时间轴视图 + 重复热力图视图' },
            { label: 'Mock 数据', value: '内置 150 条模拟警情样本（含 12 组重复簇）' },
            { label: '评测配置', value: '完整性 ≥ 90 分方可发布（自动评测）' },
          ],
        } as CardSpec,
      ],
      progress: 46, taskStats: { total: 4, done: 1, running: 1, waiting: 1 },
    },
    {
      from: 'agent', agentId: 'zcode', delay: 1500, text: '同时生成了智能体定义文件（YAML）与单测用例 6 个，全部通过：',
      cards: [
        {
          kind: 'code', title: 'Agent 定义文件', filename: 'agents/repeat-alert-agent.yaml', language: 'YAML',
          code: `apiVersion: agent.platform/v1\nkind: Agent\nmetadata:\n  name: repeat-alert-analyst\n  displayName: 重复警情分析助手\n  category: business\n  version: v1.0\nspec:\n  model: glm-5.3\n  systemPrompt: |\n    你是重复警情分析专家。按主体/地点/时间窗口\n    计算相似度并聚类为警情簇……（共1286字）\n  skills:\n    - repeat-detect        # 重复警情识别\n    - alert-history        # 历史警情查询\n    - repeat-alert-report  # 专项报告生成\n  tools:\n    - Database Query\n    - Report Generator\n  ui:\n    views: ["cluster-timeline", "repeat-heatmap"]\n  mockData:\n    alerts: 150\n    clusters: 12\n  release:\n    requireEvaluation: true\n    minCompleteness: 90`,
        } as CardSpec,
      ],
      progress: 62, nodeStatus: { 'n-zcode': 'done', 'n-verify': 'running' }, taskStats: { total: 4, done: 2, running: 1, waiting: 0 },
    },
    {
      from: 'agent', agentId: 'master', delay: 1500,
      text: '开发任务已完成。自动评测结果：完整性 94 / 一致性 96 / 引用覆盖 100，达到发布标准。本次任务经验：Zcode 负责"造智能体"，AutoClaw 负责"用智能体"。',
      cards: [
        {
          kind: 'final', duration: '6分12秒', agentCount: 1, skillCount: 5, dataSourceCount: 3, docCount: 0, videoCount: 0,
        } as CardSpec,
      ],
      progress: 100, phase: '等待发布确认', nodeStatus: { 'n-verify': 'done', 'n-summary': 'done', 'n-confirm': 'confirm' },
      taskStats: { total: 4, done: 4, running: 0, waiting: 0 },
    },
    {
      from: 'agent', agentId: 'master', delay: 900, text: '',
      cards: [
        {
          kind: 'confirm', action: 'publish',
          text: '新智能体「重复警情分析助手」已通过自动评测（完整性 94 分）。是否发布到智能体广场？',
          note: '发布后，全体业务人员即可在智能体广场查看并调用该智能体',
        } as unknown as CardSpec,
      ],
      phase: '等待人工确认', waitForConfirm: true,
    },
  ];
  return {
    taskId,
    userPrompt: '帮我创建一个新的重复警情分析 Agent。',
    members: ['master', 'zcode'],
    msgs: msgs.map((m, i) => ({ ...m, id: `${taskId}-m${i}` })),
    flow: {
      nodes: [
        { id: 'n-user', label: '用户任务', sub: '张警官', x: 0, y: 0, kind: 'user' },
        { id: 'n-master', label: '公安总控 Agent', sub: '过程监督 / 发布审核', x: 0, y: 130, kind: 'master' },
        { id: 'n-decompose', label: '需求分析', sub: '智能体开发流程', x: 0, y: 260, kind: 'phase' },
        { id: 'n-zcode', label: 'Zcode 研发 Agent', sub: 'Agent 开发 Skill', x: 0, y: 410, kind: 'agent' },
        { id: 'n-verify', label: '自动评测', sub: '完整性 / 一致性 / 引用', x: 0, y: 560, kind: 'phase' },
        { id: 'n-summary', label: '定义包就绪', sub: '提示词+Skill+工具+UI+Mock', x: 0, y: 690, kind: 'master' },
        { id: 'n-confirm', label: '人工确认发布', sub: '发布到智能体广场', x: 0, y: 820, kind: 'confirm' },
      ],
      edges: [
        { source: 'n-user', target: 'n-master' },
        { source: 'n-master', target: 'n-decompose' },
        { source: 'n-decompose', target: 'n-zcode' },
        { source: 'n-zcode', target: 'n-verify' },
        { source: 'n-verify', target: 'n-summary' },
        { source: 'n-summary', target: 'n-confirm' },
      ],
    },
    finalStats: { duration: '6分12秒', agentCount: 1, skillCount: 5, dataSourceCount: 3, docCount: 0, videoCount: 0 },
  };
}

/* ================= Task 14：Zcode vibe-coding 接口开发（多文件工程卡 + 产物查看器） ================= */
const T14_FILES = [
  {
    path: 'server/main.py', lang: 'py', done: true,
    code: [
      'from fastapi import FastAPI',
      'from server.routers import alarm_stats',
      '',
      'app = FastAPI(title="警情统计服务", version="1.0.0")',
      'app.include_router(alarm_stats.router)',
    ].join('\n'),
  },
  {
    path: 'server/routers/alarm_stats.py', lang: 'py', done: true,
    code: [
      'router = APIRouter(prefix="/api/v1")',
      '',
      '@router.get("/alarm-stats")',
      'def alarm_stats(days: int = 30, district: str | None = None):',
      '    """近 N 天警情统计：区县×类型聚合 + 环比。',
      '    行级权限：query_service 按提问人 SSO 身份注入辖区过滤"""',
      '    return query_service.aggregate(days, district)',
    ].join('\n'),
  },
  {
    path: 'server/services/query_service.py', lang: 'py', done: true,
    code: [
      'from dfe import query_dfe  # DFE 统一数据空间（语义层取数）',
      '',
      'SQL = """',
      'SELECT district, bjlx_big AS type, COUNT(*) AS cnt',
      'FROM dfe.alarm_view WHERE ts >= NOW() - :days',
      'GROUP BY district, type ORDER BY cnt DESC',
      '"""',
      '',
      'def aggregate(days, district):',
      '    return query_dfe(SQL, params={"days": days}, row_filter=district)',
    ].join('\n'),
  },
  {
    path: 'tests/test_alarm_stats.py', lang: 'py', done: true,
    code: [
      '@pytest.mark.parametrize("days", [7, 30, 90])',
      'def test_window(days): ...          # 3 用例：窗口合法性',
      'def test_row_level_perm(): ...      # 行级权限注入（越权返回空）',
      'def test_district_filter(): ...     # 辖区过滤',
      'def test_schema_drift(): ...        # bjlx→bjlx_big 映射回归（黄金样本）',
      'def test_empty_result(): ...       # 空结果约定',
      'def test_error_handle(): ...       # 异常与降级',
    ].join('\n'),
  },
  {
    path: 'README.md', lang: 'md', done: true,
    code: [
      '# 警情统计接口',
      '',
      '`GET /api/v1/alarm-stats?days=30&district=海淀区`',
      '- 聚合维度：区县 × 报警类型（大类）',
      '- 环比：与上一等长窗口自动对比',
      '- 权限：行级过滤随提问人（SSO 身份，谁问按谁的权限查）',
      '- 数据源：DFE 统一数据空间（语义层，schema 变更自动重映射）',
    ].join('\n'),
  },
];

function buildTask14(): TaskScript {
  const taskId = 'task-014';
  const msgs: Msg[] = [
    { from: 'user', delay: 600, text: '为业务系统开发一个「近 30 天警情统计」RESTful 接口：按区县和报警类型聚合、带环比，要求附带单元测试和接口文档。', progress: 2, phase: '任务创建', nodeStatus: { 'n-user': 'done', 'n-master': 'running' } },
    { from: 'agent', agentId: 'master', delay: 1300, text: '收到任务。这是业务接口开发需求，我将邀请公安研发助手 Zcode 全程处理，我负责过程监督与交付审核。', progress: 8, phase: '任务理解' },
    { from: 'system', systemIcon: 'join', delay: 700, text: '公安研发助手 Zcode 已加入群聊', progress: 10 },
    { from: 'agent', agentId: 'zcode', delay: 1200, text: '需求解析完成：聚合口径（区县×大类）、环比窗口、行级权限（随提问人 SSO 身份注入）。取数不走直连库，统一走 DFE 语义层——schema 变更可自动重映射，接口无需改代码。规划工程结构（5 个文件）：', progress: 14, phase: '需求解析', nodeStatus: { 'n-zcode': 'running', 'n-decompose': 'done' }, decomposeStep: 1, taskStats: { total: 4, done: 0, running: 1, waiting: 0 }, cards: [{ kind: 'project', title: '警情统计接口 · 工程结构', status: '规划', files: T14_FILES.map((f) => ({ ...f, done: false })) } as CardSpec] },
    { from: 'agent', agentId: 'zcode', delay: 1500, text: '核心路由已实现——统计逻辑与权限注入分离，便于测试：', progress: 40, phase: '编码实现', nodeStatus: { 'n-zcode': 'running' }, taskStats: { total: 4, done: 1, running: 1, waiting: 0 }, cards: [{ kind: 'code', title: '统计路由', filename: 'server/routers/alarm_stats.py', language: 'Python', code: T14_FILES[1].code } as CardSpec] },
    { from: 'agent', agentId: 'zcode', delay: 1600, text: '全部 5 个文件生成完毕，单元测试 8/8 通过（含行级权限越权用例与 bjlx→bjlx_big 的 schema 回归用例）：', progress: 74, phase: '编码实现', nodeStatus: { 'n-zcode': 'done', 'n-verify': 'running' }, taskStats: { total: 4, done: 2, running: 1, waiting: 0 }, cards: [{ kind: 'project', title: '警情统计接口 · 工程产物', status: '已完成', files: T14_FILES, tests: { total: 8, passed: 8, note: 'pytest · 聚合/权限/schema 回归' }, artifact: true } as CardSpec] },
    { from: 'agent', agentId: 'master', delay: 1400, text: '交付审核：代码 5 文件、单测 8/8、文档齐备；取数走 DFE 语义层，权限随人。接口代码+测试+文档已交付，可点击上方「查看产物」检视完整工程。', progress: 96, phase: '交付审核', nodeStatus: { 'n-verify': 'done', 'n-summary': 'done' }, taskStats: { total: 4, done: 4, running: 0, waiting: 0 }, cards: [{ kind: 'final', duration: '5分36秒', agentCount: 1, skillCount: 1, dataSourceCount: 1, docCount: 1, videoCount: 0 } as CardSpec] },
    {
      from: 'agent', agentId: 'master', delay: 900, text: '',
      cards: [
        {
          kind: 'confirm', action: 'done',
          text: '接口已交付并通过全部测试（8/8）。是否确认归档，并将接口文档同步至知识库？',
          note: '确认后 README 进入文档知识库，供后续业务集成查阅；工程产物可随时在产物查看器中检视',
        } as unknown as CardSpec,
      ],
      phase: '等待人工确认', waitForConfirm: true,
    },
  ];
  return {
    taskId,
    userPrompt: '为业务系统开发一个「近 30 天警情统计」RESTful 接口（含测试与文档）。',
    members: ['master', 'zcode'],
    msgs: msgs.map((m, i) => ({ ...m, id: `${taskId}-m${i}` })),
    flow: {
      nodes: [
        { id: 'n-user', label: '用户任务', sub: '刘工（研发）', x: 0, y: 0, kind: 'user' },
        { id: 'n-master', label: '公安总控 Agent', sub: '过程监督 / 交付审核', x: 0, y: 130, kind: 'master' },
        { id: 'n-decompose', label: '需求分析', sub: '接口开发流程', x: 0, y: 260, kind: 'phase' },
        { id: 'n-zcode', label: 'Zcode 研发 Agent', sub: 'vibe-coding · 多文件工程', x: 0, y: 410, kind: 'agent' },
        { id: 'n-verify', label: '单测与自检', sub: 'pytest 8/8 · 文档齐备', x: 0, y: 560, kind: 'phase' },
        { id: 'n-summary', label: '交付就绪', sub: '代码 + 测试 + 文档', x: 0, y: 690, kind: 'master' },
        { id: 'n-confirm', label: '人工确认归档', sub: '文档同步知识库', x: 0, y: 820, kind: 'confirm' },
      ],
      edges: [
        { source: 'n-user', target: 'n-master' },
        { source: 'n-master', target: 'n-decompose' },
        { source: 'n-decompose', target: 'n-zcode' },
        { source: 'n-zcode', target: 'n-verify' },
        { source: 'n-verify', target: 'n-summary' },
        { source: 'n-summary', target: 'n-confirm' },
      ],
    },
    finalStats: { duration: '5分36秒', agentCount: 1, skillCount: 1, dataSourceCount: 1, docCount: 1, videoCount: 0 },
  };
}

/* ================= 预置脚本注册表 ================= */
const DEMO1 = () =>
  buildScript({
    taskId: 'task-demo1',
    userPrompt: '帮我分析这起警情目前掌握的所有信息，结合已有材料、视频和历史数据整理事件时间线，并形成一份初步情况报告。',
    agentIds: ['case-material', 'video', 'data', 'law', 'report'],
    durationOverride: '2分18秒',
  });

const PRESETS: Record<string, () => TaskScript> = {
  'task-demo1': DEMO1,
  'task-demo2': buildDemo2,
  'task-demo3': () =>
    buildScript({
      taskId: 'task-demo3',
      userPrompt: '分析某点位 3 段监控视频，结合现场照片与录音，识别人员聚集、快速移动等事件并生成统一时间轴。',
      agentIds: ['video', 'multimodal', 'data'],
      durationOverride: '3分05秒',
    }),
  'task-demo4': buildDemo4,
  'task-demo5': buildDemo5,
  'task-014': buildTask14,
};

export function getScriptForTask(task: TaskRecord): TaskScript {
  const preset = PRESETS[task.id];
  if (preset) return preset();
  return buildScript({
    taskId: task.id,
    userPrompt: task.desc || task.title,
    agentIds: task.agents.length ? task.agents : ['case-material', 'data', 'report'],
  });
}

/** 人工确认后续消息（由指挥中心在确认时注入） */
export function confirmFollowUps(taskId: string, publish: boolean): ScriptMsg[] {
  if (publish) {
    return [
      { id: `${taskId}-cf1`, from: 'system', systemIcon: 'done', delay: 300, text: '发布成功：「重复警情分析助手」已上架智能体广场（业务类）' },
      { id: `${taskId}-cf2`, from: 'agent', agentId: 'zcode', delay: 900, text: '已发布。业务人员现在可以在智能体广场直接使用它；后续可通过评测与反馈持续迭代，形成"Zcode 造智能体 → 广场用智能体 → 反馈优化"的闭环。' },
    ];
  }
  return [
    { id: `${taskId}-cf1`, from: 'system', systemIcon: 'done', delay: 300, text: '人工确认通过，任务结果已归档' },
    {
      id: `${taskId}-cf2`, from: 'agent', agentId: 'master', delay: 1000,
      text: '本次任务的经验与执行轨迹已沉淀至知识库：可复用的查询语句、报告结构与核验要点将用于优化后续同类任务（持续进化闭环）。',
    },
  ];
}

/** 聊天输入快捷指令 */
export const QUICK_CHIPS = [
  '分析这起警情并生成报告',
  '统计最近30天警情趋势',
  '查询相关法规依据',
];

/** 会话中动态邀请 Agent 加入时生成的消息 */
export function buildAgentJoinMsgs(taskId: string, agentId: string, seq: number): ScriptMsg[] {
  const label = AGENT_LABEL[agentId] ?? agentId;
  const base = [
    { id: `${taskId}-aj${seq}-0`, from: 'system' as const, systemIcon: 'join' as const, delay: 400, text: `${label} 已加入群聊` },
    {
      id: `${taskId}-aj${seq}-1`, from: 'agent' as const, agentId: 'master', delay: 900,
      text: `已邀请${label}加入协作，正在为其分配子任务。`,
    },
  ];
  const seg = SEGMENTS[agentId];
  if (seg) {
    return [
      ...base,
      ...seg.start.map((m, i) => ({ ...m, id: `${taskId}-aj${seq}-s${i}`, nodeStatus: { [`n-${agentId}`]: 'running' as const } })),
      ...seg.result.map((m, i) => ({
        ...m,
        id: `${taskId}-aj${seq}-r${i}`,
        nodeStatus: { [`n-${agentId}`]: 'done' as const },
      })),
    ];
  }
  return base;
}

/** 用户自由输入时，总控的响应消息 */
export function buildUserReplyMsgs(taskId: string, text: string, seq: number): ScriptMsg[] {
  const user = { id: `${taskId}-ur${seq}-0`, from: 'user' as const, delay: 60, text };
  const has = (...ks: string[]) => ks.some((k) => text.includes(k));
  let master: ScriptMsg;
  if (has('趋势', '统计', '30天')) {
    master = {
      id: `${taskId}-ur${seq}-1`, from: 'agent', agentId: 'master', delay: 1200,
      text: '识别到数据分析需求。建议直接运行演示任务「近30天警情趋势分析」查看完整多智能体协作过程（含查询、图表与报告）。',
    };
  } else if (has('视频', '监控')) {
    master = {
      id: `${taskId}-ur${seq}-1`, from: 'agent', agentId: 'master', delay: 1200,
      text: '识别到视频分析需求。建议运行演示任务「视频事件分析」，观看视频 Agent 与多模态 Agent 的协同过程。',
    };
  } else if (has('Agent', '智能体', '开发', '创建')) {
    master = {
      id: `${taskId}-ur${seq}-1`, from: 'agent', agentId: 'master', delay: 1200,
      text: '识别到智能体开发需求。可运行演示任务「开发新的公安智能体」查看 Zcode 如何一键生成并发布新智能体，或在智能体广场「创建智能体 · AI 研发」中体验。',
    };
  } else {
    master = {
      id: `${taskId}-ur${seq}-1`, from: 'agent', agentId: 'master', delay: 1200,
      text: `收到您的指令：「${text.slice(0, 40)}${text.length > 40 ? '…' : ''}」。我已完成理解与拆解准备，可点击左侧对应演示任务查看完整执行过程，或通过「新建任务」发起正式协同任务。`,
    };
  }
  return [user, master];
}
