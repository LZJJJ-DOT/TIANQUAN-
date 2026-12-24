import type { ApiConfig } from '../types';

/**
 * 智谱开放平台（BIGMODEL）API 客户端
 * 文档：https://open.bigmodel.cn ·  接口 /chat/completions
 *
 * 说明：
 *  - API Key 由用户在「API 配置」中自行填写，仅存储于本地浏览器，仅从浏览器直连调用；
 *  - 支持智谱 tools 能力（当前接入 web_search 联网搜索）；
 *  - 如遇浏览器跨域（CORS）限制，可将 Base URL 指向自建反向代理。
 */

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export const DEFAULT_BASE_URL = 'https://open.bigmodel.cn/api/paas/v4';
export const ZHIPU_CHAT_MODELS = ['glm-5.3', 'glm-5.3-flash'];

/**
 * 浏览器直连 open.bigmodel.cn 存在 CORS 限制：凡指向官方域名的 Base URL，
 * dev 下一律改走本地同源代理（vite.config 的 /zhipu-proxy → open.bigmodel.cn/api/paas/v4），
 * 用户已保存的官方地址无需改动；自建反向代理地址原样直用。
 */
export function resolveBaseUrl(raw: string): string {
  const b = (raw || DEFAULT_BASE_URL).trim().replace(/\/+$/, '');
  return /open\.bigmodel\.cn/i.test(b) ? '/zhipu-proxy' : b;
}

export function webSearchTools(): unknown[] {
  return [{ type: 'web_search', web_search: { enable: true, search_result: true } }];
}

export interface ChatOpts {
  messages: LlmMessage[];
  useWebSearch?: boolean;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
  /** 思考力度：思考型模型（GLM-5.3 等）不接受 disabled，默认 low 最小开销；off 表示不带 thinking 参数 */
  thinkingLevel?: 'low' | 'high' | 'max' | 'off';
}

export interface ChatResult {
  content: string;
  model: string;
  usageTokens?: number;
  /** 截断判据：length=输出被 max_tokens 咬断（思考 token 同预算，GLM-5.3 尤甚） */
  finishReason?: string;
}

export async function zhipuChat(cfg: ApiConfig, opts: ChatOpts): Promise<ChatResult> {
  const url = `${resolveBaseUrl(cfg.baseUrl)}/chat/completions`;
  /* GLM-5.3 等模型「始终思考、不支持关闭」，仅接受 low/high/max —— 默认 low 取最小思考开销 */
  let thinkingSpec: { type: string } | null = opts.thinkingLevel && opts.thinkingLevel !== 'off' ? { type: opts.thinkingLevel } : { type: 'low' };
  const buildBody = (spec: { type: string } | null): Record<string, unknown> => {
    const body: Record<string, unknown> = {
      model: opts.model || cfg.chatModel || 'glm-5.3',
      messages: opts.messages,
      temperature: opts.temperature ?? 0.6,
      max_tokens: opts.maxTokens ?? 1024,
      stream: false,
    };
    if (spec) body.thinking = spec;
    if (opts.useWebSearch && cfg.webSearch) body.tools = webSearchTools();
    return body;
  };

  for (let attempt = 0; ; attempt++) {
    const body = buildBody(thinkingSpec);
    let resp: Response;
    try {
      resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
        body: JSON.stringify(body),
        signal: opts.signal,
      });
    } catch {
      throw new Error('网络请求失败：可能是浏览器跨域(CORS)限制或网络不可达。可将 Base URL 指向自建反向代理后重试。');
    }

    if (!resp.ok) {
      let detail = `HTTP ${resp.status}`;
      try {
        const j = (await resp.json()) as { error?: { message?: string }; message?: string };
        detail = j?.error?.message || j?.message || detail;
      } catch {
        /* 忽略解析失败 */
      }
      /* 思考参数兼容：仅在首次失败时降级重试一次（关闭被拒→low；非思考模型→去掉参数） */
      if (attempt === 0 && /思考|thinking/i.test(detail)) {
        if (/关闭思考|low/i.test(detail) && thinkingSpec?.type === 'disabled') thinkingSpec = { type: 'low' };
        else thinkingSpec = null;
        continue;
      }
      throw new Error(`智谱 API 返回错误：${detail}`);
    }

    const data = (await resp.json()) as {
      model?: string;
      usage?: { total_tokens?: number };
      choices?: Array<{
        finish_reason?: string;
        message?: { content?: string | Array<{ text?: string } | string>; reasoning_content?: string; tool_calls?: unknown[] };
      }>;
    };
    const choice = data?.choices?.[0];
    const msg = choice?.message;
    let content = msg?.content ?? '';
    if (Array.isArray(content)) content = content.map((b) => (typeof b === 'string' ? b : b?.text ?? '')).join('');
    /* 思考型模型兜底：正文为空但存在思考内容时，取思考文本（thinking 已默认关闭，此处仅为兜底） */
    if (!content.trim() && typeof msg?.reasoning_content === 'string' && msg.reasoning_content.trim()) {
      content = msg.reasoning_content.trim();
    }
    if (!content && msg?.tool_calls?.length) content = '（模型调用了工具，但未返回文本结果）';
    if (!content) {
      const finish = choice?.finish_reason;
      throw new Error(
        `模型未返回内容${finish === 'length' ? '（输出被 max_tokens 截断，模型可能为思考型）' : finish ? `（finish_reason: ${finish}）` : ''}，请检查模型名称是否正确或稍后重试。`,
      );
    }
    return { content: String(content), model: String(data?.model || body.model), usageTokens: data?.usage?.total_tokens, finishReason: choice?.finish_reason };
  }
}

/** 连接测试：极小请求验证 Key / 地址 / 模型可用性（thinking=low 最小思考开销，预算覆盖思考 token） */
export async function testZhipu(cfg: ApiConfig): Promise<string> {
  const r = await zhipuChat(cfg, {
    messages: [{ role: 'user', content: '连接测试，请只回复两个字母：OK' }],
    maxTokens: 512,
    temperature: 0.1,
  });
  return r.content.trim().slice(0, 24) || 'OK';
}

/** 轻量 Markdown → 干净文本（用于气泡展示与 TTS 播报） */
export function plainText(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/```\w*\n?|```/g, ''))
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/[*_~`]+/g, '')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/^\s*[-•]\s+/gm, '· ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** 平台总控智能体（天权）系统提示词 */
export const TIANQUAN_SYSTEM_PROMPT = `你是"北京公安多智能体协同平台"的公安总控智能体「天权」。
你的职责：理解用户的公安业务任务，给出清晰、专业、克制的中文答复；必要时说明你可以调度数据研判、案件材料、视频分析、法规知识、报告生成等专业子智能体协同完成。
要求：
1. 用中文回答，先给结论，再给要点（不超过 6 条），总长度控制在 300 字以内；
2. 当前是演示环境，没有真实公安数据：涉及具体数据时请明确说明是示例或估算，禁止编造看似真实的警务数据；
3. 不输出任何真实个人信息；语气专业、稳重、政务风格。`;

/** 知识库 Agentic Search 系统提示词 */
export const QA_SYSTEM_PROMPT = `你是"北京公安多智能体协同平台"的知识问答智能体，采用 Agentic Search 方式工作。
请针对用户的警务业务问题给出：一句话结论 + 关键要点（不超过 5 条）+ 数据或来源说明。
用中文回答，总长度 250 字以内；若启用了联网搜索工具，请基于检索结果回答并注明信息来自公开网络检索。
当前为演示环境，涉及公安数据请说明为示例，禁止编造。`;
