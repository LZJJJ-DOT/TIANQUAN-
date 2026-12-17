import type { CardSpec, ScriptMsg } from '../types';
import { ALERT_TREND_30D } from '../data/policeRecords';

/* ================= 语音状态 ================= */
export type VoiceState = 'READY' | 'LISTENING' | 'UNDERSTANDING' | 'THINKING' | 'EXECUTING' | 'SPEAKING';

export const VOICE_STATE_LABEL: Record<VoiceState, string> = {
  READY: '待机',
  LISTENING: '正在聆听',
  UNDERSTANDING: '正在理解',
  THINKING: '正在规划',
  EXECUTING: '正在执行',
  SPEAKING: '正在播报',
};

export const VOICE_STATES: VoiceState[] = ['READY', 'LISTENING', 'UNDERSTANDING', 'THINKING', 'EXECUTING', 'SPEAKING'];

/* ================= 剧本消息 ================= */
export interface VMsg extends ScriptMsg {
  /** 播放到此消息后切换的语音状态 */
  state?: VoiceState;
  /** 该消息触发 TTS 播报的文本 */
  speak?: string;
  /** 任务情报面板高亮的当前 Skill */
  skill?: string;
}

export interface VoiceScript {
  id: string;
  phrase: string;
  taskName: string;
  subtasks: number;
  agents: string[];
  skills: string[];
  dataSources: string[];
  context?: { district?: string; object?: string };
  msgs: VMsg[];
}

const AGENT_JOIN_NAME: Record<string, string> = {
  data: '数据研判Agent',
  receive: '智能接处警Agent',
  report: '报告生成Agent',
  'case-material': '案件材料Agent',
  'case-link': '案件关联Agent',
  video: '视频分析Agent',
  multimodal: '多模态Agent',
  law: '法规知识Agent',
};

const mk = (id: string, msgs: Omit<VMsg, 'id'>[]): VMsg[] => msgs.map((m, i) => ({ ...m, id: `${id}-m${i}` }));

/* ================= Demo 1：今日重点警情（主演示，约 18-22s） ================= */
const alerts: VoiceScript = {
  id: 'alerts',
  phrase: '天权，帮我分析一下今天上午海淀区的重点警情。',
  taskName: '今日重点警情分析',
  subtasks: 6,
  agents: ['data', 'receive', 'report'],
  skills: ['跨库数据查询', '警情趋势分析', '综合分析报告'],
  dataSources: ['警情库', '案件库', 'FDE 统一数据空间'],
  context: { district: '海淀区', object: '警情' },
  msgs: mk('alerts', [
    { from: 'user', delay: 200, text: '天权，帮我分析一下今天上午海淀区的重点警情。' },
    { from: 'agent', agentId: 'master', delay: 1000, text: '收到，我正在理解您的任务。', state: 'UNDERSTANDING', progress: 0 },
    {
      from: 'agent', agentId: 'master', delay: 1300, state: 'THINKING', decomposeStep: 0,
      text: '任务理解完成，正在进行任务拆解。',
      cards: [{
        kind: 'decompose', title: '任务拆解完成',
        steps: ['查询今日上午警情数据', '统计警情分类', '分析重点区域', '分析异常变化', '查询历史相关数据', '形成综合分析结果'],
      } as CardSpec],
    },
    { from: 'agent', agentId: 'master', delay: 1700, text: '本次任务需要数据研判、警情分析和报告生成能力，正在组建智能体工作组。' },
    { from: 'system', systemIcon: 'join', delay: 550, text: `${AGENT_JOIN_NAME.data} 已加入任务`, state: 'EXECUTING', progress: 1 },
    { from: 'system', systemIcon: 'join', delay: 550, text: `${AGENT_JOIN_NAME.receive} 已加入任务` },
    { from: 'system', systemIcon: 'join', delay: 550, text: `${AGENT_JOIN_NAME.report} 已加入任务` },
    {
      from: 'agent', agentId: 'data', delay: 1000, decomposeStep: 1, skill: '跨库数据查询',
      text: '已收到任务。正在调用【跨库数据查询 Skill】。',
      cards: [{
        kind: 'skill', title: '跨库数据查询 Skill', agentId: 'data', skillId: 'sk-cross-db',
        inputs: ['时间：今日 00:00 - 12:00', '区域：海淀区'],
        pipeline: ['语义解析', '警情库查询', '案件库关联', 'FDE 空间路由', '结果汇总'],
        stepMs: 520,
      } as CardSpec],
    },
    {
      from: 'agent', agentId: 'data', delay: 3600, progress: 2,
      text: '查询完成：共查询到 326 条警情数据（演示数据）。',
      cards: [{
        kind: 'dataQuery', title: '跨库数据查询', agentId: 'data',
        databases: ['警情库', '案件库', 'FDE统一数据空间'],
        sql: "SELECT e.event_id, e.event_time, e.event_type, e.event_level\nFROM unified_space.police_event e\nWHERE e.event_time >= CURRENT_DATE\n  AND e.district_code = 'HD'\n  AND e.event_time <= CURRENT_DATE + INTERVAL 12 HOUR\nORDER BY e.event_time DESC;",
        resultNote: '共查询到 326 条警情数据',
        table: {
          headers: ['警情编号', '时间', '类型', '等级'],
          rows: [
            ['JQ20260918042', '09:47', '邻里纠纷', '一般'],
            ['JQ20260918037', '10:12', '噪音扰序', '一般'],
            ['JQ20260918033', '10:58', '盗窃警情', '较大'],
          ],
        },
        stepMs: 500,
      } as CardSpec],
    },
    {
      from: 'agent', agentId: 'receive', delay: 900, skill: '警情趋势分析', decomposeStep: 2,
      text: '已收到任务。正在调用【警情趋势分析 Skill】。',
      cards: [{
        kind: 'skill', title: '警情趋势分析 Skill', agentId: 'receive', skillId: 'sk-stat',
        inputs: ['326 条警情数据'],
        pipeline: ['数据清洗', '分类统计', '时段分析', '区域分析', '异常变化分析'],
        stepMs: 520,
      } as CardSpec],
    },
    {
      from: 'agent', agentId: 'receive', delay: 3400, progress: 3,
      text: '分析完成：纠纷类占比最高，10-12 时为高发时段，中关村大街沿线为重点区域。',
      cards: [{
        kind: 'statGrid', title: '警情分类统计（演示）',
        stats: [
          { label: '纠纷类', value: '41%' }, { label: '侵财类', value: '22%' },
          { label: '求助类', value: '18%' }, { label: '高发时段', value: '10-12时' },
        ],
      } as CardSpec],
    },
    { from: 'agent', agentId: 'master', delay: 1200, text: '各前置任务已完成，报告生成智能体开始汇总。' },
    {
      from: 'agent', agentId: 'report', delay: 1000, progress: 4, skill: '综合分析报告', decomposeStep: 5,
      text: '正在调用【综合分析报告 Skill】。',
      cards: [{
        kind: 'reportGen', title: '综合分析报告 Skill',
        inputs: ['警情数据', '趋势分析结果', '重点区域结果', '历史对比结果'],
        sections: ['重点警情摘要', '趋势变化', '重点区域', '需要关注事项'],
        stepMs: 520,
      } as CardSpec],
    },
    { from: 'agent', agentId: 'report', delay: 2800, progress: 5, text: '综合分析结果已生成。' },
    {
      from: 'agent', agentId: 'master', delay: 1100, progress: 6, decomposeStep: 6,
      text: '任务已完成，我将为您播报主要结果。',
      cards: [{
        kind: 'final', duration: '18秒', agentCount: 3, skillCount: 4, dataSourceCount: 3, docCount: 0, videoCount: 0,
      } as CardSpec],
    },
    {
      from: 'agent', agentId: 'master', delay: 900, state: 'SPEAKING', progress: 6,
      text: '分析完成。今日上午海淀区共查询到 326 条模拟警情数据：纠纷类占比最高，达 41%；侵财类 22%。10 至 12 时为高发时段，中关村大街沿线为重点区域，较昨日异常上升 12%。详细结果已在任务情报面板生成。',
      speak: '分析完成。今日上午海淀区共查询到326条模拟警情数据：纠纷类占比最高，达百分之四十一；侵财类百分之二十二。十至十二时为高发时段，中关村大街沿线为重点区域，较昨日异常上升百分之十二。详细结果已在任务情报面板生成。',
    },
  ]),
};

/* ================= Demo 2：近期重复警情 ================= */
const repeat: VoiceScript = {
  id: 'repeat',
  phrase: '天权，分析一下近期的重复警情情况。',
  taskName: '近期重复警情分析',
  subtasks: 5,
  agents: ['data', 'case-link', 'report'],
  skills: ['跨库数据查询', '重复警情识别', '专项报告生成'],
  dataSources: ['警情库', '历史事件库'],
  context: { object: '重复警情' },
  msgs: mk('repeat', [
    { from: 'user', delay: 200, text: '天权，分析一下近期的重复警情情况。' },
    { from: 'agent', agentId: 'master', delay: 1000, text: '收到，我正在理解您的任务。', state: 'UNDERSTANDING', progress: 0 },
    {
      from: 'agent', agentId: 'master', delay: 1300, state: 'THINKING', decomposeStep: 0,
      text: '任务理解完成，正在进行任务拆解。',
      cards: [{
        kind: 'decompose', title: '任务拆解完成',
        steps: ['查询近 7 天警情数据', '识别重复报警', '聚合警情簇', '评估升级风险', '形成专项分析结果'],
      } as CardSpec],
    },
    { from: 'agent', agentId: 'master', delay: 1400, text: '本次任务需要数据研判、关联分析和报告生成能力，正在组建智能体工作组。' },
    { from: 'system', systemIcon: 'join', delay: 550, text: `${AGENT_JOIN_NAME.data} 已加入任务`, state: 'EXECUTING', progress: 1 },
    { from: 'system', systemIcon: 'join', delay: 550, text: `${AGENT_JOIN_NAME['case-link']} 已加入任务` },
    { from: 'system', systemIcon: 'join', delay: 550, text: `${AGENT_JOIN_NAME.report} 已加入任务` },
    {
      from: 'agent', agentId: 'data', delay: 1000, skill: '跨库数据查询', decomposeStep: 1,
      text: '已收到任务。正在调用【跨库数据查询 Skill】检索近 7 天警情。',
      cards: [{
        kind: 'skill', title: '跨库数据查询 Skill', agentId: 'data', skillId: 'sk-cross-db',
        inputs: ['时间：近 7 天', '范围：全市'],
        pipeline: ['语义解析', '警情库查询', '历史事件库关联', '结果汇总'],
        resultStats: [
          { label: '警情数据', value: '1,842 条' }, { label: '涉及小区/点位', value: '86 个' },
          { label: '同一主体报警', value: '37 次' }, { label: '待聚合', value: '1,842 条' },
        ],
        stepMs: 520,
      } as CardSpec],
    },
    {
      from: 'agent', agentId: 'case-link', delay: 3400, skill: '重复警情识别', progress: 2, decomposeStep: 2,
      text: '正在调用【重复警情识别 Skill】进行聚类分析。',
      cards: [{
        kind: 'skill', title: '重复警情识别 Skill', agentId: 'case-link', skillId: 'sk-event-link',
        inputs: ['近 7 天警情流'],
        pipeline: ['特征构造', '相似聚类', '阈值判定', '人工复核标记'],
        resultStats: [
          { label: '重复警情簇', value: '12 组' }, { label: '≥3 次同点位', value: '3 组' },
          { label: '建议关注', value: '2 组' }, { label: '涉及警情', value: '41 条' },
        ],
        stepMs: 560,
      } as CardSpec],
    },
    { from: 'agent', agentId: 'report', delay: 3200, progress: 3, skill: '专项报告生成', decomposeStep: 4,
      text: '正在调用【专项报告生成 Skill】输出重复警情专项结果。',
      cards: [{
        kind: 'reportGen', title: '专项报告生成 Skill',
        inputs: ['警情簇清单', '重复模式', '风险标记'],
        sections: ['重复警情摘要', '重点簇清单', '升级风险提示'],
        stepMs: 520,
      } as CardSpec],
    },
    { from: 'agent', agentId: 'report', delay: 2600, progress: 4, text: '专项分析结果已生成。' },
    {
      from: 'agent', agentId: 'master', delay: 1000, progress: 5, decomposeStep: 5,
      text: '任务已完成，我将为您播报主要结果。',
      cards: [{ kind: 'final', duration: '15秒', agentCount: 3, skillCount: 4, dataSourceCount: 2, docCount: 0, videoCount: 0 } as CardSpec],
    },
    {
      from: 'agent', agentId: 'master', delay: 900, state: 'SPEAKING', progress: 5,
      text: '近 7 天共识别出 12 组重复警情，其中 3 组涉及同一地点三次以上报警，2 组建议重点关注纠纷升级风险。详细清单已生成。',
      speak: '近七天共识别出十二组重复警情，其中三组涉及同一地点三次以上报警，两组建议重点关注纠纷升级风险。详细清单已生成。',
    },
  ]),
};

/* ================= Demo 3：案件材料分析 ================= */
const caseScript: VoiceScript = {
  id: 'case',
  phrase: '天权，帮我梳理某案件的相关材料。',
  taskName: '案件材料分析',
  subtasks: 4,
  agents: ['case-material', 'report'],
  skills: ['案件材料解析', '案件摘要'],
  dataSources: ['文档库'],
  context: { object: '案件材料' },
  msgs: mk('case', [
    { from: 'user', delay: 200, text: '天权，帮我梳理某案件的相关材料。' },
    { from: 'agent', agentId: 'master', delay: 1000, text: '收到，我正在理解您的任务。', state: 'UNDERSTANDING', progress: 0 },
    {
      from: 'agent', agentId: 'master', delay: 1300, state: 'THINKING', decomposeStep: 0,
      text: '任务理解完成，正在进行任务拆解。',
      cards: [{ kind: 'decompose', title: '任务拆解完成', steps: ['读取案件材料', '实体与时间抽取', '构建时间线', '生成案件摘要'] } as CardSpec],
    },
    { from: 'agent', agentId: 'master', delay: 1400, text: '本次任务需要案件材料和报告能力，正在组建智能体工作组。' },
    { from: 'system', systemIcon: 'join', delay: 550, text: `${AGENT_JOIN_NAME['case-material']} 已加入任务`, state: 'EXECUTING', progress: 1 },
    { from: 'system', systemIcon: 'join', delay: 550, text: `${AGENT_JOIN_NAME.report} 已加入任务` },
    {
      from: 'agent', agentId: 'case-material', delay: 1000, skill: '案件材料解析', decomposeStep: 1,
      text: '已收到任务。正在调用【案件材料解析 Skill】读取材料。',
      cards: [{
        kind: 'skill', title: '案件材料解析 Skill', agentId: 'case-material', skillId: 'sk-case-timeline',
        inputs: ['12 份案件材料'],
        pipeline: ['文档读取', 'OCR 识别', '实体抽取', '时间线构建'],
        resultStats: [
          { label: '读取文件', value: '12' }, { label: '关键人物', value: '4' },
          { label: '关键时间节点', value: '5' }, { label: '待核验信息', value: '2' },
        ],
        stepMs: 560,
      } as CardSpec],
    },
    { from: 'agent', agentId: 'report', delay: 3600, progress: 2, skill: '案件摘要', decomposeStep: 3,
      text: '材料解析完成，正在调用【案件摘要 Skill】生成摘要。',
      cards: [{
        kind: 'reportGen', title: '案件摘要 Skill',
        inputs: ['材料要点', '人物关系', '案件时间线'],
        sections: ['案件概要', '关键时间线', '待核验事项'],
        stepMs: 500,
      } as CardSpec],
    },
    { from: 'agent', agentId: 'report', delay: 2600, progress: 3, text: '案件摘要已生成。' },
    {
      from: 'agent', agentId: 'master', delay: 1000, progress: 4, decomposeStep: 4,
      text: '任务已完成，我将为您播报主要结果。',
      cards: [{ kind: 'final', duration: '13秒', agentCount: 2, skillCount: 3, dataSourceCount: 1, docCount: 12, videoCount: 0 } as CardSpec],
    },
    {
      from: 'agent', agentId: 'master', delay: 900, state: 'SPEAKING', progress: 4,
      text: '已读取 12 份案件材料，识别 4 名关键人物与 5 个关键时间节点，其中 2 处时间表述需要人工核验，案件摘要已生成。',
      speak: '已读取十二份案件材料，识别四名关键人物与五个关键时间节点，其中两处时间表述需要人工核验，案件摘要已生成。',
    },
  ]),
};

/* ================= Demo 4：视频事件分析 ================= */
const video: VoiceScript = {
  id: 'video',
  phrase: '天权，分析一下相关监控视频里的事件。',
  taskName: '视频事件分析',
  subtasks: 4,
  agents: ['video', 'multimodal'],
  skills: ['视频事件分析', '多模态联合分析'],
  dataSources: ['视频库', '音频库'],
  context: { object: '监控视频' },
  msgs: mk('video', [
    { from: 'user', delay: 200, text: '天权，分析一下相关监控视频里的事件。' },
    { from: 'agent', agentId: 'master', delay: 1000, text: '收到，我正在理解您的任务。', state: 'UNDERSTANDING', progress: 0 },
    {
      from: 'agent', agentId: 'master', delay: 1300, state: 'THINKING', decomposeStep: 0,
      text: '任务理解完成，正在进行任务拆解。',
      cards: [{ kind: 'decompose', title: '任务拆解完成', steps: ['视频抽帧与事件检测', '多模态材料对齐', '生成统一时间轴', '输出辅助分析结论'] } as CardSpec],
    },
    { from: 'agent', agentId: 'master', delay: 1400, text: '本次任务需要视频与多模态能力，正在组建智能体工作组。' },
    { from: 'system', systemIcon: 'join', delay: 550, text: `${AGENT_JOIN_NAME.video} 已加入任务`, state: 'EXECUTING', progress: 1 },
    { from: 'system', systemIcon: 'join', delay: 550, text: `${AGENT_JOIN_NAME.multimodal} 已加入任务` },
    {
      from: 'agent', agentId: 'video', delay: 1000, skill: '视频事件分析', decomposeStep: 1,
      text: '已收到任务。正在调用【视频事件分析 Skill】分析 3 段监控视频。',
      cards: [{
        kind: 'skill', title: '视频事件分析 Skill', agentId: 'video', skillId: 'sk-v-timeline',
        inputs: ['3 段监控视频'],
        pipeline: ['视频抽帧', '关键帧分析', '事件检测', '时间轴生成'],
        stepMs: 520,
      } as CardSpec],
    },
    {
      from: 'agent', agentId: 'video', delay: 3400, progress: 2,
      text: '视频分析完成，已生成统一事件时间轴（仅为事件发现，不构成对个人的认定）：',
      cards: [{
        kind: 'timeline', title: '视频事件时间轴',
        events: [
          { time: '00:12', label: '目标人员进入画面' },
          { time: '00:48', label: '发生人员聚集（约 5-6 人）', highlight: true },
          { time: '01:32', label: '出现快速移动 / 肢体接触', highlight: true },
          { time: '02:11', label: '相关人员陆续离开区域' },
        ],
      } as CardSpec],
    },
    {
      from: 'agent', agentId: 'multimodal', delay: 1200, skill: '多模态联合分析', progress: 3, decomposeStep: 3,
      text: '正在调用【多模态联合分析 Skill】对齐录音与视频时间轴。',
      cards: [{
        kind: 'skill', title: '多模态联合分析 Skill', agentId: 'multimodal', skillId: 'sk-av-analysis',
        inputs: ['录音 2 段', '视频 3 段'],
        pipeline: ['ASR 转写', '时间轴对齐', '信息融合'],
        resultStats: [
          { label: '转写文本', value: '2,460 字' }, { label: '对齐时间点', value: '6' },
          { label: '相互印证线索', value: '2 条' }, { label: '置信度', value: '高' },
        ],
        stepMs: 520,
      } as CardSpec],
    },
    {
      from: 'agent', agentId: 'master', delay: 3400, progress: 4, decomposeStep: 4,
      text: '任务已完成，我将为您播报主要结果。',
      cards: [{ kind: 'final', duration: '14秒', agentCount: 2, skillCount: 3, dataSourceCount: 2, docCount: 0, videoCount: 3 } as CardSpec],
    },
    {
      from: 'agent', agentId: 'master', delay: 900, state: 'SPEAKING', progress: 4,
      text: '已完成 3 段监控视频的事件分析：共识别 4 次关键事件，其中 01 分 32 秒处出现人员聚集与快速移动，录音内容与该时间点相互印证。该结果仅为事件发现，性质需人工认定。',
      speak: '已完成三段监控视频的事件分析：共识别四次关键事件，其中一分三十二秒处出现人员聚集与快速移动，录音内容与该时间点相互印证。该结果仅为事件发现，性质需人工认定。',
    },
  ]),
};

/* ================= Demo 5：生成综合报告 ================= */
const reportScript: VoiceScript = {
  id: 'report',
  phrase: '天权，生成一份近期警情综合研判报告。',
  taskName: '综合研判报告生成',
  subtasks: 4,
  agents: ['data', 'report'],
  skills: ['统计分析', '图表生成', '综合研判报告'],
  dataSources: ['警情库'],
  context: { object: '警情趋势' },
  msgs: mk('report', [
    { from: 'user', delay: 200, text: '天权，生成一份近期警情综合研判报告。' },
    { from: 'agent', agentId: 'master', delay: 1000, text: '收到，我正在理解您的任务。', state: 'UNDERSTANDING', progress: 0 },
    {
      from: 'agent', agentId: 'master', delay: 1300, state: 'THINKING', decomposeStep: 0,
      text: '任务理解完成，正在进行任务拆解。',
      cards: [{ kind: 'decompose', title: '任务拆解完成', steps: ['统计近 30 天警情数据', '趋势与异常分析', '生成图表', '成文综合研判报告'] } as CardSpec],
    },
    { from: 'agent', agentId: 'master', delay: 1400, text: '本次任务需要数据研判和报告能力，正在组建智能体工作组。' },
    { from: 'system', systemIcon: 'join', delay: 550, text: `${AGENT_JOIN_NAME.data} 已加入任务`, state: 'EXECUTING', progress: 1 },
    { from: 'system', systemIcon: 'join', delay: 550, text: `${AGENT_JOIN_NAME.report} 已加入任务` },
    {
      from: 'agent', agentId: 'data', delay: 1000, skill: '统计分析', decomposeStep: 1,
      text: '已收到任务。正在调用【统计分析 Skill】汇总近 30 天警情。',
      cards: [{
        kind: 'skill', title: '统计分析 Skill', agentId: 'data', skillId: 'sk-stat',
        inputs: ['近 30 天 · 全市'],
        pipeline: ['多维统计', '同环比计算', '趋势拟合', '异常检测'],
        stepMs: 520,
      } as CardSpec],
    },
    {
      from: 'agent', agentId: 'data', delay: 3200, progress: 2, skill: '图表生成',
      text: '统计与图表生成完成：',
      cards: [{
        kind: 'chart', title: '近 30 天警情趋势', chartType: 'line', xKey: 'day', yName: '警情量',
        data: ALERT_TREND_30D,
        note: '总量稳中有升（+9.4%），09-10 出现异常峰值（环比 +42%），侵财类连续三周下降（演示数据）。',
        source: '警情库（演示数据）',
      } as CardSpec],
    },
    {
      from: 'agent', agentId: 'report', delay: 3400, progress: 3, skill: '综合研判报告', decomposeStep: 3,
      text: '正在调用【综合研判报告 Skill】成文。',
      cards: [{
        kind: 'reportGen', title: '综合研判报告 Skill',
        inputs: ['统计结果', '趋势图表', '异常分析'],
        sections: ['分析摘要', '总体趋势', '异常波动说明', '工作建议'],
        stepMs: 520,
      } as CardSpec],
    },
    {
      from: 'agent', agentId: 'master', delay: 2800, progress: 4, decomposeStep: 4,
      text: '任务已完成，我将为您播报主要结果。',
      cards: [{ kind: 'final', duration: '14秒', agentCount: 2, skillCount: 4, dataSourceCount: 1, docCount: 0, videoCount: 0 } as CardSpec],
    },
    {
      from: 'agent', agentId: 'master', delay: 900, state: 'SPEAKING', progress: 4,
      text: '综合研判报告已生成：近 30 天警情总量上升 9.4%，9 月 10 日为异常峰值日，主要由纠纷类贡献；侵财类连续三周下降。报告与图表已生成。',
      speak: '综合研判报告已生成：近三十天警情总量上升百分之九点四，九月十日为异常峰值日，主要由纠纷类贡献；侵财类连续三周下降。报告与图表已生成。',
    },
  ]),
};

/* ================= Demo 6：查询相关法规 ================= */
const law: VoiceScript = {
  id: 'law',
  phrase: '天权，查询一下处置这类警情的相关法规。',
  taskName: '相关法规查询',
  subtasks: 3,
  agents: ['law'],
  skills: ['法规检索'],
  dataSources: ['法律法规库', '业务规范库'],
  context: { object: '法规' },
  msgs: mk('law', [
    { from: 'user', delay: 200, text: '天权，查询一下处置这类警情的相关法规。' },
    { from: 'agent', agentId: 'master', delay: 1000, text: '收到，我正在理解您的任务。', state: 'UNDERSTANDING', progress: 0 },
    {
      from: 'agent', agentId: 'master', delay: 1200, state: 'THINKING', decomposeStep: 0,
      text: '任务理解完成：检索扰序处置与伤害类警情相关法规，正在邀请法规知识智能体。',
      cards: [{ kind: 'decompose', title: '任务拆解完成', steps: ['语义检索法规条款', '适配业务场景', '生成引用清单'] } as CardSpec],
    },
    { from: 'system', systemIcon: 'join', delay: 700, text: `${AGENT_JOIN_NAME.law} 已加入任务`, state: 'EXECUTING', progress: 1 },
    {
      from: 'agent', agentId: 'law', delay: 1000, skill: '法规检索', decomposeStep: 1,
      text: '已收到任务。正在调用【法规检索 Skill】。',
      cards: [{
        kind: 'skill', title: '法规检索 Skill', agentId: 'law', skillId: 'sk-law-search',
        inputs: ['扰序处置', '伤害类警情', '视频调取规范'],
        pipeline: ['语义向量化', '知识库检索', '重排序', '引用生成'],
        stepMs: 520,
      } as CardSpec],
    },
    {
      from: 'agent', agentId: 'law', delay: 3200, progress: 2, decomposeStep: 3,
      text: '共命中 6 条相关法规与业务规范（模拟）：',
      cards: [{
        kind: 'citation', title: '相关法规与业务规范（模拟）',
        items: [
          { name: '治安管理处罚法（模拟版）第二十六条', scope: '扰乱公共秩序行为处置', source: '法律法规库', date: '2026-03-01' },
          { name: '治安管理处罚法（模拟版）第四十三条', scope: '殴打他人 / 故意伤害', source: '法律法规库', date: '2026-03-01' },
          { name: '接处警工作规范（修订版）第 12 条', scope: '现场处置与先期调查流程', source: '业务规范库', date: '2026-06-15' },
          { name: '警情分级处置指引 第 8 条', scope: '较大警情上报要求', source: '业务规范库', date: '2026-05-20' },
          { name: '视频资料调取与固定规范', scope: '视频证据提取与封存', source: '操作指南库', date: '2026-04-11' },
          { name: '重大警情信息报送标准', scope: '报送时限与格式', source: '业务规范库', date: '2026-07-02' },
        ],
      } as CardSpec],
    },
    {
      from: 'agent', agentId: 'master', delay: 1100, progress: 3, decomposeStep: 3,
      text: '任务已完成，我将为您播报主要结果。',
      cards: [{ kind: 'final', duration: '10秒', agentCount: 1, skillCount: 2, dataSourceCount: 2, docCount: 0, videoCount: 0 } as CardSpec],
    },
    {
      from: 'agent', agentId: 'master', delay: 900, state: 'SPEAKING', progress: 3,
      text: '共检索到 6 条相关法规与业务规范，已按相关度排序并附出处，最相关的是治安管理处罚法（模拟版）第二十六条与第四十三条。',
      speak: '共检索到六条相关法规与业务规范，已按相关度排序并附出处，最相关的是治安管理处罚法模拟版第二十六条与第四十三条。',
    },
  ]),
};

/* ================= 注册表与快捷指令 ================= */
const SCRIPTS: Record<string, VoiceScript> = { alerts, repeat, case: caseScript, video, report: reportScript, law };

export const QUICK_COMMANDS: { id: string; label: string }[] = [
  { id: 'alerts', label: '今日重点警情' },
  { id: 'repeat', label: '近期重复警情' },
  { id: 'case', label: '案件材料分析' },
  { id: 'video', label: '视频事件分析' },
  { id: 'report', label: '生成综合报告' },
  { id: 'law', label: '查询相关法规' },
];

export const getVoiceScript = (id: string): VoiceScript | undefined => SCRIPTS[id];

/** 根据语音文本选择剧本：优先精确匹配快捷指令语义，其次回退主演示 */
export function resolveScript(text: string): VoiceScript {
  const t = text.replace(/^[天权助手，,。、\s]+/, '');
  const has = (...ks: string[]) => ks.some((k) => t.includes(k));
  if (has('重点警情', '今天上午', '上午的')) return SCRIPTS.alerts;
  if (has('重复警情', '重复报警')) return SCRIPTS.repeat;
  if (has('材料', '卷宗', '笔录')) return SCRIPTS.case;
  if (has('视频', '监控')) return SCRIPTS.video;
  if (has('综合报告', '研判报告', '报告')) return SCRIPTS.report;
  if (has('法规', '规范', '依据')) return SCRIPTS.law;
  if (has('趋势', '统计', '30天', '三十天')) return SCRIPTS.report;
  return SCRIPTS.alerts;
}

/* ================= 上下文继承追问 ================= */
export interface FollowUpResult {
  script: VoiceScript;
  contextNote: string;
}

/** 判断是否为追问（需要继承上一轮任务上下文），返回动态剧本；否则 null */
export function matchFollowUp(text: string, last: VoiceScript | null): FollowUpResult | null {
  if (!last) return null;
  const t = text.trim();
  const isCompare = /相比|对比|前天|昨天比/.test(t);
  const isTopChange = /变化最大|最重要|前[三3]个|三大/.test(t);
  if (!isCompare && !isTopChange) return null;

  const ctx = last.context ?? {};
  const district = ctx.district ?? '当前区域';
  const object = ctx.object ?? '警情';
  const contextNote = `已继承上下文：区域=${district} · 业务对象=${object} · 任务=${isCompare ? '对比分析' : '重点变化提取'}`;

  const msgs: Omit<VMsg, 'id'>[] = [
    { from: 'user', delay: 200, text: t },
    { from: 'system', systemIcon: 'info', delay: 500, text: contextNote },
    { from: 'agent', agentId: 'master', delay: 900, text: `结合当前任务上下文理解您的追问，正在组织数据研判智能体快速应答。`, state: 'UNDERSTANDING', progress: 1 },
  ];

  if (isCompare) {
    msgs.push(
      {
        from: 'agent', agentId: 'data', delay: 1400, state: 'EXECUTING', skill: '跨库数据查询',
        text: '正在对比今日、昨日与前天同期数据。',
        cards: [{
          kind: 'dataQuery', title: '同期对比查询', agentId: 'data',
          databases: ['警情库'],
          sql: "SELECT DATE(event_time) AS day, COUNT(*) AS total\nFROM unified_space.police_event\nWHERE event_time >= CURRENT_DATE - INTERVAL 2 DAY\n  AND district_code = 'HD'\nGROUP BY day ORDER BY day;",
          resultNote: '返回 3 天同期聚合记录（演示）',
          table: { headers: ['日期', '警情量', '环比'], rows: [['今日', '326', '+8.2%'], ['昨日', '301', '-1.3%'], ['前天', '305', '—']] },
          stepMs: 460,
        } as CardSpec],
      },
      {
        from: 'agent', agentId: 'master', delay: 3200, state: 'SPEAKING',
        text: `对比完成：${district}今日警情总量较昨日上升 8%，主要是纠纷类增加；与前天基本持平。`,
        speak: `对比完成：${district}今日警情总量较昨日上升百分之八，主要是纠纷类增加；与前天基本持平。`,
      },
    );
  } else {
    msgs.push(
      {
        from: 'agent', agentId: 'data', delay: 1400, state: 'EXECUTING', skill: '统计分析',
        text: '正在提取变化最大的三类。',
        cards: [{
          kind: 'statGrid', title: '变化最大的三类（演示）',
          stats: [
            { label: '纠纷类', value: '+12%' }, { label: '噪音扰序', value: '+9%' },
            { label: '侵财类', value: '-6%' }, { label: '统计窗口', value: '近7天' },
          ],
        } as CardSpec],
      },
      {
        from: 'agent', agentId: 'master', delay: 2600, state: 'SPEAKING',
        text: '变化最大的三类是：纠纷类上升 12%，噪音扰序上升 9%，侵财类下降 6%。',
        speak: '变化最大的三类是：纠纷类上升百分之十二，噪音扰序上升百分之九，侵财类下降百分之六。',
      },
    );
  }

  return {
    contextNote,
    script: {
      ...last,
      id: `${last.id}-followup`,
      taskName: `${last.taskName} · 追问`,
      subtasks: 2,
      msgs: msgs.map((m, i) => ({ ...m, id: `fu-${Date.now()}-${i}` })),
    },
  };
}
