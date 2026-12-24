import type { LucideIcon } from 'lucide-react';

/* ================= 页面导航 ================= */
export type PageKey =
  | 'dashboard'
  | 'tianquan'
  | 'agents'
  | 'skills'
  | 'datafusion'
  | 'multimodal'
  | 'knowledge'
  | 'evaluation'
  | 'models'
  | 'admin';

/* ================= 智能体 ================= */
export type AgentCategory = 'business' | 'data' | 'dev' | 'multimodal' | 'knowledge' | 'manage';
export type AgentStatus = 'online' | 'busy' | 'idle' | 'offline';

export interface AgentSkillRef {
  skillId: string;
  enabled: boolean;
  priority: number;
}

export interface AgentVersion {
  version: string;
  date: string;
  changes: string;
  successRate: number;
}

export interface Agent {
  id: string;
  name: string;
  short: string;
  role: string;
  intro: string;
  duties: string[];
  category: AgentCategory;
  status: AgentStatus;
  modelId: string;
  kbIds: string[];
  toolIds: string[];
  skills: AgentSkillRef[];
  todayTasks: number;
  totalTasks: number;
  successRate: number;
  avgDuration: string;
  lastUsed: string;
  icon: LucideIcon;
  gradient: string; // tailwind 渐变 class
  isMaster?: boolean;
  published: boolean; // Zcode 演示发布后可见
  version: string;
  versions: AgentVersion[];
}

export const AGENT_CATEGORY_LABEL: Record<AgentCategory, string> = {
  business: '业务类',
  data: '数据类',
  dev: '研发类',
  multimodal: '多模态类',
  knowledge: '知识类',
  manage: '管理类',
};

export const AGENT_STATUS_LABEL: Record<AgentStatus, string> = {
  online: '在线',
  busy: '执行中',
  idle: '空闲',
  offline: '离线',
};

/* ================= Skill ================= */
export type SkillCategory = 'data' | 'document' | 'video' | 'knowledge' | 'dev' | 'report' | 'collab';

export interface Skill {
  id: string;
  name: string;
  category: SkillCategory;
  intro: string;
  input: string;
  output: string;
  toolIds: string[];
  calls: number;
  successRate: number;
  version: string;
  updatedAt: string;
  workflow: string[];
}

export const SKILL_CATEGORY_LABEL: Record<SkillCategory, string> = {
  data: '数据 Skill',
  document: '文档 Skill',
  video: '视频 Skill',
  knowledge: '知识 Skill',
  dev: '研发 Skill',
  report: '报告 Skill',
  collab: '协同 Skill',
};

/* ================= 工具 / 模型 ================= */
export interface Tool {
  id: string;
  name: string;
  desc: string;
  calls: number;
  status: 'connected';
  boundSkillCount: number;
  /** 工具定义（详情抽屉展示）：bash 型只有程序；schema 型 = JSON Schema + 程序 + 描述 */
  def?: {
    kind: 'bash' | 'schema';
    description: string;
    schema?: string;
    program: string;
  };
}

export interface ModelInfo {
  id: string;
  name: string;
  type: string;
  desc: string;
  contextLen: string;
  calls: number;
  latency: string;
  status: 'connected';
  trend: number[];
}

/* ================= 数据库（DFE） ================= */
export interface DbField {
  name: string;
  type: string;
  semantic: string;
}

export interface DbTable {
  id: string;
  name: string;
  cnName: string;
  rows: number;
  fields: DbField[];
}

export interface DbSource {
  id: string;
  name: string;
  desc: string;
  kind: 'structured' | 'unstructured';
  rowsLabel: string;
  status: 'connected';
  tables: DbTable[];
  /** 融合产物：该源映射到的语义视图及其物理来源表（缺省=非结构化进向量空间 / 演示子集未含），详情抽屉「语义视图」Tab 真实预览+血缘 */
  views?: { name: string; from: string }[];
}

/* ================= 知识库 ================= */
export interface KnowledgeDoc {
  id: string;
  title: string;
  kb: string;
  type: string;
  date: string;
  chunks: number;
  status: '已入库' | '处理中';
}

/* ================= 任务 ================= */
export type TaskStatus = 'running' | 'confirm' | 'done' | 'waiting' | 'error' | 'paused';

export interface TaskRecord {
  id: string;
  title: string;
  desc: string;
  creator: string;
  master: string;
  agents: string[];
  status: TaskStatus;
  createdAt: string;
  duration: string;
  result: string;
  progress: number;
  phase: string;
  favorite: boolean;
  demo?: boolean; // 内置演示任务（可一键回放）
  tag?: string;
}

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  running: '执行中',
  confirm: '待人工确认',
  done: '已完成',
  waiting: '等待中',
  error: '异常',
  paused: '已暂停',
};

/* ================= 群聊消息与脚本 ================= */
export type FlowNodeStatus = 'waiting' | 'running' | 'done' | 'confirm' | 'error';

export type CardSpec =
  | {
      kind: 'skill';
      title: string;
      agentId: string;
      skillId?: string;
      inputs: string[];
      pipeline: string[];
      resultStats?: { label: string; value: string }[];
      resultNote?: string;
      resultButton?: string;
      stepMs?: number;
    }
  | {
      kind: 'dataQuery';
      title: string;
      agentId: string;
      databases: string[];
      sql?: string;
      resultNote?: string;
      table?: { headers: string[]; rows: string[][] };
      relation?: { center: string; items: { name: string; rel: string }[] };
      stepMs?: number;
    }
  | { kind: 'timeline'; title: string; events: { time: string; label: string; highlight?: boolean }[] }
  | { kind: 'citation'; title: string; items: { name: string; scope: string; source: string; date: string }[] }
  | { kind: 'decompose'; title: string; steps: string[] }
  | { kind: 'reportGen'; title: string; inputs: string[]; sections: string[]; stepMs?: number }
  | {
      kind: 'final';
      duration: string;
      agentCount: number;
      skillCount: number;
      dataSourceCount: number;
      docCount: number;
      videoCount: number;
      stepMs?: number;
    }
  | { kind: 'confirm'; text: string; note?: string }
  | {
      kind: 'chart';
      title: string;
      chartType: 'line' | 'bar';
      xKey: string;
      yName: string;
      data: Record<string, string | number>[];
      note?: string;
      source?: string;
    }
  | { kind: 'code'; title: string; filename: string; language: string; code: string }
  | {
      kind: 'project'; title: string; status: '规划' | '编码中' | '已完成';
      files: { path: string; lang: string; code: string; done?: boolean }[];
      tests?: { total: number; passed: number; note?: string };
      artifact?: boolean;
    }
  | { kind: 'agentDef'; name: string; desc: string; items: { label: string; value: string }[] }
  | { kind: 'statGrid'; title: string; stats: { label: string; value: string; icon?: string }[] };

export interface ScriptMsg {
  id: string;
  from: 'user' | 'system' | 'agent';
  agentId?: string;
  text?: string;
  cards?: CardSpec[];
  delay: number; // 距上一条消息延时 ms
  progress?: number; // 播放到此消息后的总进度 0-100
  phase?: string; // 当前阶段
  nodeStatus?: Record<string, FlowNodeStatus>;
  taskStats?: { total: number; done: number; running: number; waiting: number };
  decomposeStep?: number;
  waitForConfirm?: boolean; // 播放到此暂停，等待人工确认
  systemIcon?: 'join' | 'leave' | 'info' | 'done' | 'warn';
}

export interface FlowNodeDef {
  id: string;
  label: string;
  sub?: string;
  x: number;
  y: number;
  kind?: 'user' | 'master' | 'phase' | 'agent' | 'report' | 'confirm';
}

export interface FlowEdgeDef {
  source: string;
  target: string;
}

export interface TaskScript {
  taskId: string;
  userPrompt: string;
  members: string[];
  msgs: ScriptMsg[];
  flow: { nodes: FlowNodeDef[]; edges: FlowEdgeDef[] };
  finalStats: {
    duration: string;
    agentCount: number;
    skillCount: number;
    dataSourceCount: number;
    docCount: number;
    videoCount: number;
  };
}

/* ================= 评测 / 运行记录 ================= */
export interface RunRecord {
  id: string;
  time: string;
  agentId: string;
  task: string;
  skill: string;
  duration: string;
  status: '成功' | '成功' | '失败' | '重试';
}

export interface EvalRecord {
  id: string;
  time: string;
  agentId: string;
  taskType: string;
  completeness: number;
  consistency: number;
  citation: number;
  skillExec: number;
  overall: number;
  conclusion: '优秀' | '良好' | '合格' | '需改进';
}

/* ================= 警务模拟数据 ================= */
export interface MockAlert {
  id: string;
  time: string;
  district: string;
  location: string;
  type: string;
  level: '一般' | '较大' | '重大';
  status: '已处置' | '处置中' | '待反馈';
  officer: string;
  desc: string;
}

export interface MockCase {
  id: string;
  name: string;
  type: string;
  status: '侦办中' | '已侦结' | '移交';
  createdAt: string;
  officer: string;
  alertIds: string[];
  summary: string;
}

export interface MockPerson {
  id: string;
  name: string;
  tags: string[];
  note: string;
}

export interface MockVehicle {
  id: string;
  plate: string;
  brand: string;
  color: string;
  owner: string;
  appears: number;
}

export interface MockDoc {
  id: string;
  title: string;
  type: string;
  caseId: string;
  pages: number;
  date: string;
}

export interface MockVideo {
  id: string;
  point: string;
  district: string;
  duration: string;
  date: string;
  size: string;
}

/* ================= 通知 ================= */
export interface Notification {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
  type: 'task' | 'confirm' | 'system' | 'publish';
}

/* ================= 智谱 API 接入配置 ================= */
export interface ApiConfig {
  /** 智谱开放平台 API Key（仅存于本地浏览器 localStorage） */
  apiKey: string;
  /** 接口地址（默认 https://open.bigmodel.cn/api/paas/v4，可指向自建代理规避跨域） */
  baseUrl: string;
  /** 对话模型（glm-5.3 / glm-5.3-flash / 自定义） */
  chatModel: string;
  /** 启用 BIGMODEL 联网搜索工具（web_search） */
  webSearch: boolean;
  /** 最近一次连接测试结果 */
  lastTest?: { ok: boolean; message: string; time: string };
}

/* ================= 模型角色体系（Provider → 模型 → 角色绑定） ================= */
export type ModelRole =
  | 'speech_recognition_realtime'
  | 'orchestrator'
  | 'agent_default'
  | 'multimodal'
  | 'speech_synthesis_realtime'
  | 'realtime_voice';

export const MODEL_ROLE_LABEL: Record<ModelRole, string> = {
  speech_recognition_realtime: '实时语音识别',
  orchestrator: '天权主控',
  agent_default: 'Agent 推理',
  multimodal: '多模态',
  speech_synthesis_realtime: '实时语音合成',
  realtime_voice: '实时语音交互',
};

/** 角色绑定（模型更换只在模型与工具中心完成，业务代码仅读 ModelRole） */
export interface RoleBinding {
  modelId: string;
  displayName: string;
  enabled: boolean;
  lastTest?: { ok: boolean; message: string; time: string };
}

/** 模型调用日志（禁止记录 Key / 鉴权 / 敏感数据） */
export interface ModelLogEntry {
  id: string;
  time: string;
  model: string;
  module: string;
  reqId?: string;
  status: '成功' | '失败';
  durationMs: number;
  tokens?: number;
  note?: string;
}
