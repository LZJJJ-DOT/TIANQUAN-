import type { ApiConfig } from '../types';
import { zhipuChat, plainText, type ChatOpts, type ChatResult, type LlmMessage } from './zhipuClient';

/**
 * 天权助手 · 智能决策层服务
 * Speech → Text → Reasoning(AgentPlan) → Agent Execution → Text(Display/Speech) → Speech
 * 所有调用带日志（时间/模型/模块/请求ID/状态/耗时/Token），禁止记录 Key 与鉴权信息。
 */

export interface LogMeta {
  module: string;
  log: (entry: { model: string; module: string; status: '成功' | '失败'; durationMs: number; tokens?: number; note?: string; reqId?: string }) => void;
}

let reqSeq = 1;

/** 带日志的模型调用（统一入口） */
export async function chatLogged(cfg: ApiConfig, opts: ChatOpts, meta: LogMeta): Promise<ChatResult> {
  const model = opts.model || cfg.chatModel || 'glm-5.3';
  const reqId = `req-${String(reqSeq++).padStart(4, '0')}`;
  const t0 = performance.now();
  try {
    const r = await zhipuChat(cfg, opts);
    meta.log({
      model: r.model || model,
      module: meta.module,
      status: '成功',
      durationMs: Math.round(performance.now() - t0),
      tokens: r.usageTokens,
      reqId,
    });
    return r;
  } catch (e) {
    meta.log({
      model,
      module: meta.module,
      status: '失败',
      durationMs: Math.round(performance.now() - t0),
      note: e instanceof Error ? e.message.slice(0, 50) : '调用失败',
      reqId,
    });
    throw e;
  }
}

/* ================= AgentPlan：总控模型结构化输出 ================= */

export interface AgentPlan {
  taskId: string;
  taskName: string;
  taskSummary: string;
  needAgents: string[];
  subtasks: Array<{ id: string; title: string; assignedAgent: string }>;
  needHumanConfirmation: boolean;
  confirmationReason?: string;
}

const AVAILABLE_AGENTS_DESC = [
  '数据研判Agent', '智能接处警Agent', '案件材料Agent', '案件关联Agent', '视频分析Agent',
  '多模态Agent', '法规知识Agent', '报告生成Agent', '数据融合Agent', '公安研发ZcodeAgent',
].join(' / ');

export function buildPlanMessages(userQuery: string, history: LlmMessage[]): LlmMessage[] {
  return [
    {
      role: 'system',
      content: `你是天权公安总控大模型（orchestrator）。请分析用户的公安业务任务并返回严格 JSON（不要使用 markdown 代码块，不要输出 JSON 以外的任何文字），格式：
{"taskName":"简短任务名","taskSummary":"一句话概述","needAgents":["Agent名1","Agent名2"],"subtasks":[{"id":"T1","title":"子任务标题","assignedAgent":"Agent名"}],"needHumanConfirmation":false,"confirmationReason":""}
可选 Agent：${AVAILABLE_AGENTS_DESC}。
要求：needAgents 从可选列表中选择 1-4 个；subtasks 为 3-6 个、按执行顺序；报告类结果交给 报告生成Agent；needHumanConfirmation 仅在涉及结论性/敏感性内容时为 true。当前为演示环境，无真实公安数据。`,
    },
    ...history,
    { role: 'user', content: userQuery },
  ];
}

/** 解析模型返回的 AgentPlan（容错：剥代码块围栏、截取首尾花括号；失败返回 null） */
export function parseAgentPlan(raw: string, fallbackQuery: string): AgentPlan | null {
  try {
    let s = raw.replace(/```(?:json)?/g, '').trim();
    const a = s.indexOf('{');
    const b = s.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    const obj = JSON.parse(s.slice(a, b + 1)) as Partial<AgentPlan>;
    if (!obj.taskName || !Array.isArray(obj.subtasks) || obj.subtasks.length === 0) return null;
    const subtasks = (obj.subtasks as AgentPlan['subtasks'])
      .filter((t) => t && t.title)
      .slice(0, 6)
      .map((t, i) => ({ id: t.id || `T${i + 1}`, title: String(t.title).slice(0, 40), assignedAgent: t.assignedAgent || obj.needAgents?.[0] || '数据研判Agent' }));
    if (subtasks.length === 0) return null;
    const needAgents = Array.from(new Set(subtasks.map((t) => t.assignedAgent))).slice(0, 4);
    return {
      taskId: `TASK-${String(Date.now()).slice(-6)}`,
      taskName: String(obj.taskName).slice(0, 20),
      taskSummary: String(obj.taskSummary || fallbackQuery).slice(0, 80),
      needAgents,
      subtasks,
      needHumanConfirmation: !!obj.needHumanConfirmation,
      confirmationReason: obj.confirmationReason ? String(obj.confirmationReason).slice(0, 80) : undefined,
    };
  } catch {
    return null;
  }
}

/* ================= 最终汇总：Display 与 Speech 分离 ================= */

export function buildSynthesisMessages(
  userQuery: string,
  plan: AgentPlan | null,
  history: LlmMessage[],
): LlmMessage[] {
  return [
    {
      role: 'system',
      content: `你是天权公安总控大模型，负责汇总多智能体执行结果并输出最终答复（演示环境，业务数据为模拟）。
输出格式（严格遵守）：
第一部分：屏幕完整版 —— 一个小标题 + 3-6 条要点（每条一行，含关键数据时注明为演示模拟）；
然后新起一行输出分隔标记：===SPEECH===
第二部分：语音精简版 —— 50-150 个中文字、2-5 句话，只讲最重要的结论，不要朗读数据明细。`,
    },
    ...history,
    {
      role: 'user',
      content: plan
        ? `用户任务：${userQuery}\n执行计划：${plan.taskName}（${plan.subtasks.map((t) => t.title).join('；')}）\n请输出最终汇总。`
        : `用户任务：${userQuery}\n请输出最终汇总。`,
    },
  ];
}

/** 拆分 Display / Speech（无标记时回退：语音取前两句） */
export function splitDisplaySpeech(content: string): { display: string; speech: string } {
  const clean = plainText(content);
  const idx = clean.indexOf('===SPEECH===');
  if (idx >= 0) {
    const display = clean.slice(0, idx).trim();
    const speech = clean.slice(idx + '===SPEECH==='.length).trim();
    if (display && speech) return { display, speech };
  }
  const sentences = clean.split(/(?<=[。！？!?\n])/).filter((s) => s.trim());
  const speech = sentences.slice(0, 4).join('').replace(/\n+/g, ' ').slice(0, 160);
  return { display: clean, speech: speech || clean.slice(0, 120) };
}
