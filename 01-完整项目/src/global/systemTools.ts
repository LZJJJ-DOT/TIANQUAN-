import type { PageKey, TaskRecord } from '../types';

/**
 * Tianquan Global Agent · System Action Bus + System/Business Tools
 *
 * 语音模型（Realtime 层）只产生结构化 SystemAction，不直接操作 React 组件；
 * SystemActionBus 负责：验证 →（分级确认）→ 执行 → 返回 ActionResult。
 * 操作权限分级：L1 无需确认 / L2 视情况确认 / L3 必须人工确认。
 */

export interface SystemAction {
  id: string;
  type: string;
  parameters: Record<string, unknown>;
  requireConfirmation: boolean;
}

export interface ActionResult {
  actionId: string;
  success: boolean;
  message: string;
  data?: unknown;
}

export type ActionLevel = 1 | 2 | 3;

/** Tool 注册表：名称 → 权限级别（L3 需人工确认卡片） */
export const TOOL_LEVELS: Record<string, ActionLevel> = {
  navigate_to: 1, open_agent: 1, open_task: 1, open_skill: 1, open_data_source: 1,
  switch_tab: 1, show_task_detail: 1, back: 1, search_system: 1, focus_entity: 1,
  create_agent_task: 2, create_agent_team: 2, call_agent: 2, run_skill: 2,
  query_database: 2, query_fde: 2, query_knowledge: 2, delegate_complex_task: 2,
  analyze_document: 2, analyze_video: 2, analyze_image: 2, generate_report: 2, create_chart: 2,
  modify_config: 3, delete_content: 3, publish_agent: 3, write_operation: 3,
};

/** 语音模块名 → 平台页面 */
export const MODULE_BY_NAME: Array<[RegExp, PageKey]> = [
  [/工作台|总览|首页/, 'dashboard'],
  [/指挥中心/, 'command'],
  [/完整天权|天权助手页/, 'tianquan'],
  [/智能体广场|Agent广场/, 'agents'],
  [/Skill中心|技能中心/, 'skills'],
  [/数据融合|FDE/, 'datafusion'],
  [/多模态/, 'multimodal'],
  [/Zcode|研发/, 'zcode'],
  [/知识库/, 'knowledge'],
  [/评测|进化/, 'evaluation'],
  [/模型与工具|模型中心/, 'models'],
  [/系统管理|系统设置/, 'admin'],
];

export function moduleByName(text: string): PageKey | null {
  for (const [re, key] of MODULE_BY_NAME) if (re.test(text)) return key;
  return null;
}

/** 执行上下文：由调用方（App 根组件）从 useApp() 提供平台能力 */
export interface BusContext {
  page: PageKey;
  setPage: (p: PageKey) => void;
  agents: Array<{ id: string; name: string; desc?: string }>;
  setDetailAgentId: (id: string | null) => void;
  tasks: Array<{ id: string; title: string; status: string; progress: number; phase: string }>;
  setActiveTaskId: (id: string | null) => void;
  addTask: (t: Omit<TaskRecord, 'id'>) => string;
  skills?: Array<{ id: string; name: string }>;
  dataSources?: Array<{ id: string; name: string }>;
  toast: (msg: string, type?: 'success' | 'warn' | 'info') => void;
  log: (entry: { model: string; module: string; status: '成功' | '失败'; durationMs: number; note?: string }) => void;
}

let actionSeq = 1;

export function makeAction(type: string, parameters: Record<string, unknown> = {}): SystemAction {
  const level = TOOL_LEVELS[type] ?? 2;
  return {
    id: `ACTION-${String(actionSeq++).padStart(3, '0')}`,
    type,
    parameters,
    requireConfirmation: level === 3,
  };
}

/** 全局搜索：Agent / Skill / 任务 / 数据源 */
export function searchSystem(ctx: BusContext, q: string): Array<{ kind: string; id: string; name: string }> {
  const hit = (s: string) => s.toLowerCase().includes(q.toLowerCase());
  return [
    ...ctx.agents.filter((a) => hit(a.name) || hit(a.desc ?? '')).map((a) => ({ kind: 'Agent', id: a.id, name: a.name })),
    ...(ctx.skills ?? []).filter((s) => hit(s.name)).map((s) => ({ kind: 'Skill', id: s.id, name: s.name })),
    ...ctx.tasks.filter((t) => hit(t.title) || hit(t.id)).map((t) => ({ kind: '任务', id: t.id, name: t.title })),
    ...(ctx.dataSources ?? []).filter((d) => hit(d.name)).map((d) => ({ kind: '数据源', id: d.id, name: d.name })),
  ].slice(0, 8);
}

/**
 * SystemActionBus.execute —— 验证并执行结构化 Action
 * L3（requireConfirmation）的动作必须先经人工确认卡片，由调用方在确认后再调用本方法。
 */
export function executeSystemAction(action: SystemAction, ctx: BusContext): ActionResult {
  const t0 = performance.now();
  const done = (success: boolean, message: string, data?: unknown): ActionResult => {
    ctx.log({
      model: 'Tianquan Global Agent', module: '天权Global Agent',
      status: success ? '成功' : '失败', durationMs: Math.round(performance.now() - t0),
      note: `${action.type}${success ? '' : ' · ' + message.slice(0, 20)}`,
    });
    if (success) ctx.toast(`天权 · ${message}`);
    return { actionId: action.id, success, message, data };
  };

  const p = action.parameters;
  switch (action.type) {
    case 'navigate_to': {
      const key = String(p.module ?? '') as PageKey;
      const valid: PageKey[] = ['dashboard', 'command', 'tianquan', 'agents', 'skills', 'datafusion', 'multimodal', 'zcode', 'knowledge', 'evaluation', 'models', 'admin'];
      if (!valid.includes(key)) return done(false, `未知模块：${key}`);
      ctx.setPage(key);
      return done(true, `已打开${MODULE_LABEL[key]}`);
    }
    case 'open_agent': {
      const id = String(p.agentId ?? '');
      const agent = ctx.agents.find((a) => a.id === id || a.name.includes(id));
      if (!agent) return done(false, `未找到智能体：${id}`);
      ctx.setDetailAgentId(agent.id);
      ctx.setPage('agents');
      return done(true, `已打开 ${agent.name}`, agent);
    }
    case 'open_task':
    case 'show_task_detail': {
      const id = String(p.taskId ?? '');
      const task = ctx.tasks.find((t) => t.id === id || t.title.includes(id));
      if (!task) return done(false, `未找到任务：${id}`);
      ctx.setActiveTaskId(task.id);
      ctx.setPage('command');
      return done(true, `已打开任务 ${task.title}`, task);
    }
    case 'open_skill': {
      const id = String(p.skillId ?? '');
      const skill = (ctx.skills ?? []).find((s) => s.id === id || s.name.includes(id));
      if (!skill) return done(false, `未找到 Skill：${id}`);
      ctx.setPage('skills');
      return done(true, `已打开 Skill ${skill.name}`, skill);
    }
    case 'open_data_source': {
      const id = String(p.dataSourceId ?? '');
      const ds = (ctx.dataSources ?? []).find((d) => d.id === id || d.name.includes(id));
      if (!ds) return done(false, `未找到数据源：${id}`);
      ctx.setPage('datafusion');
      return done(true, `已打开数据源 ${ds.name}`, ds);
    }
    case 'back':
      window.history.back();
      return done(true, '已返回上一页');
    case 'switch_tab':
      return done(true, `已切换到 ${String(p.tab ?? '')} Tab（演示模拟）`);
    case 'focus_entity':
      return done(true, `已在当前页面聚焦 ${String((p as { type?: string }).type ?? '对象')}（演示模拟）`, p);
    case 'search_system': {
      const q = String(p.query ?? '');
      const results = searchSystem(ctx, q);
      if (results.length === 0) return done(false, `未搜索到与「${q}」相关的内容`);
      return done(true, `搜索「${q}」：${results.length} 条结果`, results);
    }
    /* ---------- Business Tools ---------- */
    case 'create_agent_task':
    case 'delegate_complex_task': {
      const query = String(p.query ?? '新任务');
      const title = query.length > 18 ? `${query.slice(0, 18)}…` : query;
      const id = ctx.addTask({
        title,
        desc: `天权语音创建：${query}`,
        creator: '张警官（语音）',
        master: 'master',
        agents: ['data', 'report'],
        status: 'running',
        createdAt: new Date().toLocaleString('zh-CN', { hour12: false }),
        duration: '刚刚',
        result: '',
        progress: 5,
        phase: '任务理解',
        favorite: false,
      });
      ctx.setActiveTaskId(id);
      ctx.setPage('command');
      return done(true, `任务已创建并交由主控模型拆解（${title}）`, { taskId: id });
    }
    case 'query_task_status': {
      const id = String(p.taskId ?? '') || ctx.tasks.find((t) => t.status === 'RUNNING')?.id;
      const task = ctx.tasks.find((t) => t.id === id);
      if (!task) return done(false, '当前没有进行中的任务');
      return done(true, `${task.title}：${task.phase}，进度约 ${task.progress}%`, task);
    }
    default:
      return done(false, `未注册的 Tool：${action.type}`);
  }
}

export const MODULE_LABEL: Record<PageKey, string> = {
  dashboard: '工作台', command: '指挥中心', tianquan: '天权助手', agents: '智能体广场',
  skills: 'Skill 中心', datafusion: '数据融合中心', multimodal: '多模态中心', zcode: 'Zcode 智能研发',
  knowledge: '知识库', evaluation: '评测与进化', models: '模型与工具', admin: '系统管理',
};
