/**
 * 阿里云百炼（DashScope）· 千问语音 Adapter 层
 *
 * 天权助手所有语音能力（识别/合成/实时对话）唯一 Provider = dashscope。
 * 每个协议独立 Adapter，禁止互相套用：
 *  - QwenAsrRealtimeAdapter   qwen3-asr-flash-realtime    · Workspace/公共 Realtime WebSocket
 *  - QwenTtsRealtimeAdapter   qwen3-tts-instruct-flash-realtime · Realtime TTS WebSocket（pcm 24k，禁 encode_format）
 *  - QwenOmniRealtimeAdapter  qwen3.8-omni-flash-realtime · Workspace Realtime WebSocket（全局语音对话）
 *
 * 安全约束：API Key / Workspace ID 仅存本地浏览器 localStorage；日志禁止记录 Key。
 */

export interface DashScopeCfg {
  apiKey: string;
  workspaceId: string;
  region: 'cn-beijing' | 'ap-southeast-1';
  enabled: boolean;
}

/** 调用前参数校验：缺配置直接给前端提示，不浪费一次 API 调用 */
export function validateSpeechConfig(cfg: DashScopeCfg | null, need: { workspace?: boolean; model?: string } = {}): string | null {
  if (!cfg || !cfg.enabled) return '阿里云百炼 Provider 未启用，请到「模型与工具中心」配置';
  if (!cfg.apiKey.trim()) return '未配置 DashScope API Key，请到「模型与工具中心 → 阿里云百炼」填写';
  if (need.workspace && !cfg.workspaceId.trim()) return '该模型需要 Workspace ID（实时模型走 Workspace 级 Realtime 地址），请在阿里云百炼 Provider 中配置';
  if (need.model && !need.model.trim()) return '模型 ID 为空，请在模型卡片中填写';
  return null;
}

/**
 * Realtime WebSocket 地址。
 * 关键事实（实测）：DashScope WS 只认 Authorization Header，而浏览器 WebSocket 无法带自定义 Header。
 * 因此本地开发经 Vite 最小代理（/dashscope-ws）把 query 中的 dskey 转为上游 Header；
 * Key 仅存浏览器，代理只在内存转发。非本地环境回退直连（可能被 401 拒绝，需自建代理）。
 */
export function qwenWsUrl(cfg: DashScopeCfg, model: string, kind: 'omni' | 'asr' | 'tts'): string {
  /* 路由策略（实测收敛）：统一走公共域名 + X-DashScope-WorkSpace Header（dsws）
     —— TTS 卡以该模式实测通过；Workspace 子域在部分模型上会触发 4401 模型白名单限制 */
  const host = cfg.region === 'cn-beijing' ? 'dashscope.aliyuncs.com' : 'dashscope.ap-southeast-1.aliyuncs.com';
  const path = '/api-ws/v1/realtime';
  const isLocal = typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
  const dsws = cfg.workspaceId.trim() ? `&dsws=${encodeURIComponent(cfg.workspaceId.trim())}` : '';
  if (isLocal) {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    return `${proto}://${window.location.host}/dashscope-ws${path}?dst=${encodeURIComponent(host)}&model=${encodeURIComponent(model)}&dskey=${encodeURIComponent(cfg.apiKey)}${dsws}`;
  }
  return `wss://${host}${path}?model=${encodeURIComponent(model)}&Authorization=${encodeURIComponent(`Bearer ${cfg.apiKey}`)}`;
}

/** HTTP 端点地址：本地经 Vite 代理规避 CORS；Key/Workspace 由代理注入 Header */
export function qwenHttpUrl(cfg: DashScopeCfg, path: string): string {
  const host = cfg.region === 'cn-beijing' ? 'dashscope.aliyuncs.com' : 'dashscope.ap-southeast-1.aliyuncs.com';
  const isLocal = typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
  if (isLocal) {
    const dsws = cfg.workspaceId.trim() ? `&dsws=${encodeURIComponent(cfg.workspaceId.trim())}` : '';
    return `${window.location.origin}/dashscope-http${path}?dst=${encodeURIComponent(host)}&dskey=${encodeURIComponent(cfg.apiKey)}${dsws}`;
  }
  return `https://${host}${path}`;
}

/** 1211/1214 等错误码 → 业务可读提示 */
export function friendlySpeechError(codeLike: string, raw: string): string {
  if (/1211/.test(codeLike)) return `模型调用失败：请检查模型ID、Realtime Endpoint、Workspace ID 及地域是否一致。（技术详情：${raw.slice(0, 90)}）`;
  if (/1214/.test(codeLike)) return `TTS参数不兼容，请检查 response_format 和 sample_rate 配置。（技术详情：${raw.slice(0, 90)}）`;
  if (/4401|whitelist|permission denied/i.test(codeLike + raw)) return `模型权限不足（4401）：该模型未在当前业务空间的模型白名单中。请到 阿里云百炼控制台 → 业务空间管理 → 模型白名单/模型服务 添加 qwen3.8-omni-flash-realtime；或在模型卡片改绑已开通的实时模型（如 qwen3-omni-flash-realtime）。（技术详情：${raw.slice(0, 70)}）`;
  if (/401|Unauthorized|鉴权/.test(codeLike + raw)) return `鉴权失败：请检查 DashScope API Key 是否正确、是否与 Workspace 同地域。（技术详情：${raw.slice(0, 90)}）`;
  return raw.slice(0, 140);
}

/* ---------------- 共享：WS 消息封装 ---------------- */

function wsOpen(url: string, timeoutMs = 8000): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const ws = new WebSocket(url);
    const fail = (msg: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error(msg));
    };
    const timer = window.setTimeout(() => {
      try { ws.close(); } catch { /* ignore */ }
      fail('WebSocket 连接超时：请检查 Workspace ID / 地域 / 网络（本地代理不可用或跨域拦截）');
    }, timeoutMs);
    ws.onopen = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ws);
    };
    /* 服务端拒绝时会先 onerror 再 onclose（close code/reason 携带真实原因，如 4401 白名单） */
    ws.onerror = () => {
      if (settled) return;
      const nav = ws as WebSocket & { _closeInfo?: string };
      window.setTimeout(() => {
        fail(`WebSocket 连接失败${nav._closeInfo ? `（${nav._closeInfo}）` : '：Endpoint / 鉴权 / Workspace 配置可能不正确，或本地代理未启动'}`);
      }, 120);
    };
    ws.onclose = (e: CloseEvent) => {
      (ws as WebSocket & { _closeInfo?: string })._closeInfo = e.code ? `服务端关闭 code ${e.code}${e.reason ? '：' + e.reason.slice(0, 100) : ''}` : '';
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        reject(new Error(`WebSocket 被关闭（code ${e.code}${e.reason ? '：' + e.reason.slice(0, 120) : ''}）`));
      }
    };
  });
}

let eventSeq = 0;
function makeEventId(): string {
  eventSeq += 1;
  return `event_${Date.now().toString(16)}${eventSeq.toString(16)}${Math.random().toString(16).slice(2, 10)}`;
}

/** 官方 SDK 要求：每条上行消息必须携带 event_id（event_<hex>），否则服务端可能直接断开 */
function wsSend(ws: WebSocket, obj: Record<string, unknown>): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify({ event_id: makeEventId(), ...obj }));
}

interface Ev { type?: string; [k: string]: unknown }

function wsOnce(ws: WebSocket, timeoutMs: number): Promise<{ ev: Ev; raw: string }> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(`等待模型事件超时（${timeoutMs}ms）`)), timeoutMs);
    const onMsg = (e: MessageEvent) => {
      window.clearTimeout(timer);
      ws.removeEventListener('message', onMsg);
      try {
        resolve({ ev: JSON.parse(String(e.data)) as Ev, raw: String(e.data) });
      } catch {
        resolve({ ev: {}, raw: String(e.data) });
      }
    };
    const onErr = () => {
      window.clearTimeout(timer);
      reject(new Error('WebSocket 在等待响应时断开'));
    };
    ws.addEventListener('message', onMsg, { once: true });
    ws.addEventListener('error', onErr, { once: true });
  });
}

/* ---------------- PCM 播放器（24kHz Mono s16le → AudioContext Float32） ---------------- */

export class PcmAudioPlayer {
  private ctx: AudioContext | null = null;
  private nextTime = 0;
  private sources: AudioBufferSourceNode[] = [];

  enqueue(base64Pcm: string, sampleRate = 24000): void {
    try {
      if (!this.ctx) {
        const AC: typeof AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
        this.nextTime = this.ctx.currentTime;
      }
      const bin = atob(base64Pcm);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const samples = new Int16Array(bytes.buffer);
      const f32 = new Float32Array(samples.length);
      for (let i = 0; i < samples.length; i++) f32[i] = samples[i] / 32768;
      const buf = this.ctx.createBuffer(1, f32.length, sampleRate);
      buf.copyToChannel(f32, 0);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.ctx.destination);
      const now = this.ctx.currentTime;
      if (this.nextTime < now + 0.05) this.nextTime = now + 0.05;
      src.start(this.nextTime);
      this.nextTime += buf.duration;
      src.onended = () => {
        this.sources = this.sources.filter((s) => s !== src);
      };
      this.sources.push(src);
    } catch {
      /* 播放失败静默（文本通道仍可用） */
    }
  }

  stop(): void {
    this.sources.forEach((s) => {
      try { s.stop(); } catch { /* ignore */ }
    });
    this.sources = [];
    if (this.ctx) this.nextTime = this.ctx.currentTime;
  }

  pause(): void {
    void this.ctx?.suspend().catch(() => undefined);
  }

  resume(): void {
    void this.ctx?.resume().catch(() => undefined);
  }

  close(): void {
    this.stop();
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }
}

/** 连接性测试：真实建立对应模型的 WebSocket 并等待首个事件（Omni 卡片测试用） */
export async function qwenWsHandshake(cfg: DashScopeCfg, model: string, kind: 'omni' | 'asr' | 'tts'): Promise<number> {
  const t0 = performance.now();
  const ws = await wsOpen(qwenWsUrl(cfg, model, kind));
  try {
    await wsOnce(ws, 6000);
    return Math.round(performance.now() - t0);
  } finally {
    try { ws.close(); } catch { /* ignore */ }
  }
}

/* ---------------- 音频工具：Blob → PCM16 Int16（16kHz Mono，跳过 WAV 头） ---------------- */

export async function blobToPcm16_16k(input: Blob): Promise<Int16Array> {
  const { toWav16k } = await import('./speechClient');
  const wav = await toWav16k(input);
  const buf = new Uint8Array(await wav.arrayBuffer());
  /* 44 字节标准 WAV 头（toWav16k 产出）之后是 PCM16 数据 */
  return new Int16Array(buf.buffer.slice(44));
}

function pcm16ToBase64(samples: Int16Array): string {
  const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode(...bytes.subarray(i, i + CH));
  return btoa(s);
}

/* ================= QwenAsrRealtimeAdapter · qwen3-asr-flash-realtime ================= */

export class QwenAsrRealtimeAdapter {
  /** 一次性转写：建连 → session.update(pcm16k) → 推音频 → commit → 取 transcript */
  static async transcribeOnce(cfg: DashScopeCfg, model: string, audio: Blob): Promise<{ text: string; durationMs: number }> {
    const t0 = performance.now();
    const pcm = await blobToPcm16_16k(audio);
    if (pcm.length < 8000) throw new Error('录音过短（<0.5s），请多说一会儿');
    const ws = await wsOpen(qwenWsUrl(cfg, model, 'asr'));
    let partialText = '';
    try {
      await wsOnce(ws, 6000); /* session.created */
      /* 官方文档协议（qwen3-asr-flash-realtime）：
         input_audio_format='pcm'（非 Omni 的 pcm16）+ 顶层 sample_rate=16000 + 低延迟 VAD 预设 */
      wsSend(ws, {
        type: 'session.update',
        session: {
          input_audio_format: 'pcm',
          sample_rate: 16000,
          input_audio_transcription: { language: 'zh' },
          turn_detection: { type: 'server_vad', threshold: 0.0, silence_duration_ms: 400 },
        },
      });
      await wsOnce(ws, 6000).catch(() => undefined); /* session.updated（容错） */
      /* 分片上行（约 200ms/片）；VAD 模式下服务端自动检测语音并触发识别（无需手动 commit） */
      const CHUNK = 3200;
      for (let i = 0; i < pcm.length; i += CHUNK) {
        wsSend(ws, { type: 'input_audio_buffer.append', audio: pcm16ToBase64(pcm.subarray(i, i + CHUNK)) });
      }
      /* 官方收尾：session.finish → 服务端返回 session.finished；VAD 已在静音 400ms 后自动产出转写 */
      wsSend(ws, { type: 'session.finish' });
      const deadline = 20000;
      const start = performance.now();
      for (;;) {
        if (performance.now() - start > deadline) throw new Error('识别超时：未在 20s 内返回转写结果');
        const { ev, raw } = await wsOnce(ws, 4000).catch(() => ({ ev: {} as Ev, raw: '' }));
        /* 官方结果事件：completed（最终，文本在 transcript） / .text（中间 stash 结果） */
        if (ev.type === 'conversation.item.input_audio_transcription.completed' || ev.type === 'input_audio_transcription.completed') {
          const t = String(ev.transcript ?? '').trim();
          if (t) return { text: t, durationMs: Math.round(performance.now() - t0) };
        }
        if (ev.type === 'conversation.item.input_audio_transcription.text' || (ev.transcript !== undefined)) {
          const t = String(ev.transcript ?? '').trim();
          if (t) partialText = t; /* 记录中间结果 */
          continue;
        }
        if (ev.type === 'response.audio_transcript.delta' && typeof ev.delta === 'string') {
          partialText += String(ev.delta);
          continue;
        }
        if (ev.type === 'session.finished' || ev.type === 'session.done' || ev.type === 'response.done') {
          if (partialText.trim()) return { text: partialText.trim(), durationMs: Math.round(performance.now() - t0) };
          throw new Error('连接正常但未返回转写：请检查 Workspace ID 与模型是否匹配，或稍后重试');
        }
        if (ev.type === 'error') {
          const err = ev.error as { code?: string; message?: string } | undefined;
          throw new Error(friendlySpeechError(String(err?.code ?? ''), String(err?.message ?? raw)));
        }
      }
    } finally {
      try { ws.close(); } catch { /* ignore */ }
    }
  }
}

/* ================= QwenTtsRealtimeAdapter · qwen3-tts-instruct-flash-realtime ================= */

export interface TtsRealtimeResult { durationMs: number; firstChunkMs: number; audioSec: number }

export class QwenTtsRealtimeAdapter {
  /** 实时合成并播放：session.update(server_commit/pcm/24000) → 发文本 → PCM 分片 → PcmAudioPlayer */
  static async speak(
    cfg: DashScopeCfg,
    model: string,
    text: string,
    opts: { voice?: string; player: PcmAudioPlayer } = { player: new PcmAudioPlayer() },
  ): Promise<TtsRealtimeResult> {
    const t0 = performance.now();
    const ws = await wsOpen(qwenWsUrl(cfg, model, 'tts'));
    const player = opts.player;
    try {
      await wsOnce(ws, 6000); /* session.created */
      /* 官方 SDK 协议（dashscope/audio/qwen_tts_realtime）：仅 voice/mode/response_format/sample_rate/language_type，严禁 encode_format */
      wsSend(ws, {
        type: 'session.update',
        session: { mode: 'server_commit', voice: opts.voice || 'Cherry', language_type: 'Chinese', response_format: 'pcm', sample_rate: 24000 },
      });
      await wsOnce(ws, 6000).catch(() => undefined); /* session.updated（容错） */
      wsSend(ws, { type: 'input_text_buffer.append', text });
      wsSend(ws, { type: 'input_text_buffer.commit' });
      let firstChunkMs = 0;
      let samples = 0;
      return await new Promise<TtsRealtimeResult>((resolve, reject) => {
        const timer = window.setTimeout(() => finish(), 30000);
        const finish = () => {
          window.clearTimeout(timer);
          try { ws.close(); } catch { /* ignore */ }
          resolve({ durationMs: Math.round(performance.now() - t0), firstChunkMs, audioSec: samples / 24000 });
        };
        ws.onmessage = (e) => {
          try {
            const ev = JSON.parse(String(e.data)) as Ev;
            if (ev.type === 'response.audio.delta' || ev.delta !== undefined) {
              if (!firstChunkMs) firstChunkMs = Math.round(performance.now() - t0);
              const d = String(ev.delta ?? '');
              if (d) {
                const bin = atob(d);
                samples += bin.length / 2;
                player.enqueue(d, 24000);
              }
            } else if (ev.type === 'response.done' || ev.type === 'session.done') {
              wsSend(ws, { type: 'session.finish' });
              window.setTimeout(finish, 400);
            } else if (ev.type === 'error') {
              window.clearTimeout(timer);
              const err = ev.error as { code?: string; message?: string } | undefined;
              reject(new Error(friendlySpeechError(String(err?.code ?? ''), String(err?.message ?? String(e.data)))));
            }
          } catch {
            /* 忽略无法解析的分片 */
          }
        };
        ws.onerror = () => {
          window.clearTimeout(timer);
          reject(new Error('TTS WebSocket 中断（网络或鉴权异常）'));
        };
        ws.onclose = (e: CloseEvent) => {
          window.clearTimeout(timer);
          reject(new Error(`TTS 连接被服务端关闭（code ${e.code}${e.reason ? '：' + e.reason.slice(0, 120) : ''}）`));
        };
      });
    } finally {
      /* player 由调用方生命周期管理 */
    }
  }
}

/* ================= QwenOmniRealtimeAdapter · qwen3.8-omni-flash-realtime（全局语音对话） ================= */

export type OmniStatus = 'connecting' | 'listening' | 'thinking' | 'speaking' | 'closed' | 'error';

/** Omni Function Calling 工具定义（OpenAI realtime 风格） */
export interface OmniToolDef {
  type: 'function';
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

/** Omni 自动降级链：首选绑定模型 4401（未开通/白名单）时依次尝试备选，首个可用者生效 */
export const OMNI_FALLBACK_MODELS = ['qwen-audio-3.0-realtime-flash', 'qwen-omni-turbo-realtime', 'qwen3.8-omni-flash-realtime'];

export class QwenOmniRealtimeAdapter {
  private ws: WebSocket | null = null;
  private t0 = performance.now();
  private player = new PcmAudioPlayer();
  private micCtx: AudioContext | null = null;
  private micStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private tools?: OmniToolDef[];
  private cfgRef: DashScopeCfg | null = null;
  private fallbacks: string[] = [];

  constructor(
    cfg: DashScopeCfg,
    private model: string,
    private handlers: {
      onStatus: (s: OmniStatus) => void;
      onUserTranscript: (t: string) => void;
      onAssistantDelta: (t: string) => void;
      onAssistantDone: (t: string) => void;
      onDuration?: (ms: number) => void;
      onError: (m: string) => void;
      /** Function Calling：返回工具执行结果（JSON 字符串），适配器负责回传并触发新一轮播报 */
      onFunctionCall?: (call: { name: string; arguments: string; callId: string }) => Promise<string>;
      /** 自动降级切换模型时通知（用于写回绑定与界面提示） */
      onModelSwitched?: (modelId: string) => void;
    },
    opts: { tools?: OmniToolDef[]; fallbacks?: string[] } = {},
  ) {
    this.tools = opts.tools;
    this.fallbacks = [...(opts.fallbacks ?? OMNI_FALLBACK_MODELS).filter((m) => m !== model)];
    this.cfgRef = cfg;
    void this.connect(cfg);
  }

  private async connect(cfg: DashScopeCfg) {
    try {
      this.handlers.onStatus('connecting');
      const ws = await wsOpen(qwenWsUrl(cfg, this.model, 'omni'));
      this.ws = ws;
      ws.onmessage = (e) => this.handle(String(e.data));
      ws.onclose = () => {
        this.player.stop();
        this.handlers.onStatus('closed');
      };
      /* 官方 SDK（omni_realtime.py）：input/output_audio_format=pcm16 + server_vad + voice；可选注册 Function Calling 工具 */
      const session: Record<string, unknown> = {
        input_audio_format: 'pcm16',
        output_audio_format: 'pcm16',
        turn_detection: { type: 'server_vad' },
        voice: 'Cherry',
      };
      if (this.tools?.length) session.tools = this.tools;
      wsSend(ws, { type: 'session.update', session });
      this.handlers.onStatus('listening');
      this.startMic();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      /* 4401（模型未在业务空间开通）→ 自动降级尝试备选模型，首个可用者接管 */
      if (/4401|whitelist|permission denied/i.test(msg) && this.fallbacks.length > 0 && this.cfgRef) {
        const next = this.fallbacks.shift()!;
        this.model = next;
        this.handlers.onModelSwitched?.(next);
        this.player = new PcmAudioPlayer();
        void this.connect(this.cfgRef);
        return;
      }
      this.handlers.onError(msg);
    }
  }

  private text = '';
  private handle(raw: string): void {
    let ev: Ev;
    try {
      ev = JSON.parse(raw) as Ev;
    } catch {
      return;
    }
    switch (ev.type) {
      case 'input_audio_buffer.speech_started':
        this.player.stop(); /* Barge-In 打断 */
        this.text = '';
        this.handlers.onStatus('listening');
        break;
      case 'conversation.item.input_audio_transcription.completed':
        if (String(ev.transcript ?? '').trim()) this.handlers.onUserTranscript(String(ev.transcript).trim());
        this.handlers.onStatus('thinking');
        break;
      case 'response.created':
        this.text = '';
        this.handlers.onStatus('thinking');
        break;
      case 'response.audio_transcript.delta':
        this.text += String(ev.delta ?? '');
        this.handlers.onAssistantDelta(String(ev.delta ?? ''));
        break;
      case 'response.audio.delta': {
        const d = ev.delta as string | undefined;
        if (d) this.player.enqueue(d, 24000);
        this.handlers.onStatus('speaking');
        break;
      }
      case 'response.function_call_arguments.done':
      case 'conversation.item.function_call': {
        /* Function Calling：解析参数 → 本地执行 → 回传结果 → 触发模型播报反馈 */
        const name = String(ev.name ?? (ev.item as { name?: string } | undefined)?.name ?? '');
        const args = String(ev.arguments ?? (ev.item as { arguments?: string } | undefined)?.arguments ?? '{}');
        const callId = String(ev.call_id ?? ev.item_id ?? `call_${Date.now()}`);
        if (name && this.handlers.onFunctionCall) {
          void this.handlers
            .onFunctionCall({ name, arguments: args, callId })
            .then((output) => {
              wsSend(this.ws!, { type: 'conversation.item.create', item: { type: 'function_call_output', call_id: callId, output } });
              wsSend(this.ws!, { type: 'response.create' });
            })
            .catch((e) => {
              wsSend(this.ws!, { type: 'conversation.item.create', item: { type: 'function_call_output', call_id: callId, output: JSON.stringify({ success: false, message: String(e) }) } });
              wsSend(this.ws!, { type: 'response.create' });
            });
        }
        break;
      }
      case 'response.done':
        this.handlers.onAssistantDone(this.text.trim());
        this.handlers.onDuration?.(Math.round(performance.now() - this.t0));
        this.handlers.onStatus('listening');
        break;
      case 'error': {
        const err = ev.error as { message?: string; code?: string } | undefined;
        const msg = friendlySpeechError(String(err?.code ?? ''), String(err?.message ?? raw));
        if (/4401|whitelist|permission denied/i.test(msg) && this.fallbacks.length > 0 && this.cfgRef) {
          const next = this.fallbacks.shift()!;
          try { this.ws?.close(); } catch { /* ignore */ }
          this.ws = null;
          this.model = next;
          this.handlers.onModelSwitched?.(next);
          this.player = new PcmAudioPlayer();
          void this.connect(this.cfgRef);
          break;
        }
        this.handlers.onError(msg);
        break;
      }
      default:
        break;
    }
  }

  /** 麦克风 48k Float32 → 16k PCM16 分片上行 */
  private startMic(): void {
    if (this.micCtx) return;
    void (async () => {
      try {
        const AC: typeof AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AC();
        this.micCtx = ctx;
        this.micStream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
        const src = ctx.createMediaStreamSource(this.micStream);
        const processor = ctx.createScriptProcessor(4096, 1, 1);
        processor.onaudioprocess = (e) => {
          const input = e.inputBuffer.getChannelData(0);
          const ratio = ctx.sampleRate / 16000;
          const outLen = Math.floor(input.length / ratio);
          const out = new Int16Array(outLen);
          for (let i = 0; i < outLen; i++) {
            const s0 = Math.floor(i * ratio);
            const s1 = Math.min(input.length, Math.floor((i + 1) * ratio));
            let sum = 0;
            for (let j = s0; j < s1; j++) sum += input[j];
            const v = sum / Math.max(1, s1 - s0);
            out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
          }
          wsSend(this.ws!, { type: 'input_audio_buffer.append', audio: pcm16ToBase64(out) });
        };
        src.connect(processor);
        processor.connect(ctx.destination);
        this.processor = processor;
      } catch (e) {
        this.handlers.onError(`麦克风开启失败：${e instanceof Error ? e.message : e}`);
      }
    })();
  }

  /** 文字交互：把键盘输入送入实时会话（与语音同一条链路，模型语音应答） */
  sendText(text: string): void {
    if (!text.trim() || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    wsSend(this.ws, {
      type: 'conversation.item.create',
      item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] },
    });
    wsSend(this.ws, { type: 'response.create' });
  }

  close(): void {
    try { this.ws?.close(); } catch { /* ignore */ }
    this.ws = null;
    if (this.processor) this.processor.onaudioprocess = null;
    try { this.processor?.disconnect(); } catch { /* ignore */ }
    this.micStream?.getTracks().forEach((t) => t.stop());
    void this.micCtx?.close().catch(() => undefined);
    this.micCtx = null;
    this.player.close();
    this.handlers.onStatus('closed');
  }
}
