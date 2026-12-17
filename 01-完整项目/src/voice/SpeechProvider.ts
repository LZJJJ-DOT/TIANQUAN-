/**
 * 天权助手 · 语音能力统一接口层
 *
 * 语音模型只负责「听」和「说」；任务理解 / 拆解 / Agent 调度仍由
 * 主大模型 + AutoClaw 完成（页面业务逻辑不感知具体语音实现）。
 *
 * 实现：
 *  - MockSpeechProvider        ASR 按剧本模拟、TTS 按时长模拟
 *  - BrowserSpeechProvider     TTS 使用浏览器 SpeechSynthesis（真实播报）；
 *                              ASR 可选使用 SpeechRecognition（实验，需麦克风授权）
 *  - QwenSpeechProvider        阿里云百炼千问语音（ASR-Realtime + TTS-Realtime WebSocket）
 * 预留：千问 Omni WebRTC 接入位（连续语音 / VAD / 打断式对话已由 WS Adapter 覆盖）
 */

export interface SpeechProvider {
  /** 供应者名称（用于界面标注） */
  readonly name: string;
  /** ASR 能力是否真实可用 */
  readonly asrAvailable: boolean;
  /** TTS 能力是否真实可用 */
  readonly ttsAvailable: boolean;
  /** 开始聆听 */
  startListening(): void;
  /** 停止聆听 */
  stopListening(): void;
  /** 语音转文字（第一阶段为剧本模拟 / 浏览器识别结果） */
  transcribe(audio: Blob): Promise<string>;
  /** 停止聆听并等待识别结果（智谱 ASR：上传录音→返回文本）；不可用时返回空串 */
  stopAndTranscribe?(): Promise<string>;
  /** 文字转语音播报，resolve 于播报结束 */
  speak(text: string): Promise<void>;
  /** 暂停播报 */
  pauseSpeaking(): void;
  /** 恢复播报 */
  resumeSpeaking(): void;
  /** 停止播报 */
  stopSpeaking(): void;
}

/* ===================== Mock（默认，演示零依赖） ===================== */

export class MockSpeechProvider implements SpeechProvider {
  readonly name = 'Mock 语音引擎（演示）';
  readonly asrAvailable = false;
  readonly ttsAvailable = false;

  startListening(): void {
    /* 演示：不采集真实音频 */
  }
  stopListening(): void {
    /* 演示：不采集真实音频 */
  }
  async transcribe(_audio: Blob): Promise<string> {
    return '';
  }
  async speak(text: string): Promise<void> {
    // 按中文播报语速(~4字/秒)模拟时长，保证状态机节奏与真实播报一致
    await sleep(Math.min(9000, Math.max(1200, text.length * 240)));
  }
  pauseSpeaking(): void {
    /* 演示：无操作 */
  }
  resumeSpeaking(): void {
    /* 演示：无操作 */
  }
  stopSpeaking(): void {
    /* 演示：无操作 */
  }
}

/* ===================== Browser Speech API ===================== */

type AnySpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onend: (() => void) | null;
};

function getRecognitionCtor(): (new () => AnySpeechRecognition) | null {
  const w = window as unknown as { SpeechRecognition?: new () => AnySpeechRecognition; webkitSpeechRecognition?: new () => AnySpeechRecognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export class BrowserSpeechProvider implements SpeechProvider {
  readonly name = '浏览器语音引擎（Speech API）';
  readonly asrAvailable: boolean;
  readonly ttsAvailable: boolean;

  private recognition: AnySpeechRecognition | null = null;
  private finalText = '';
  private interim = '';
  private onInterim: ((t: string) => void) | null = null;
  private onFinal: ((t: string) => void) | null = null;
  private currentUtter: SpeechSynthesisUtterance | null = null;
  private speakResolve: (() => void) | null = null;

  constructor() {
    this.asrAvailable = !!getRecognitionCtor();
    this.ttsAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  /** 注册实时识别回调（页面用于渐进显示 ASR 文本） */
  setCallbacks(onInterim: (t: string) => void, onFinal: (t: string) => void) {
    this.onInterim = onInterim;
    this.onFinal = onFinal;
  }

  startListening(): void {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    this.finalText = '';
    this.interim = '';
    const rec = new Ctor();
    rec.lang = 'zh-CN';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const t = r[0]?.transcript ?? '';
        if (r.isFinal) this.finalText += t;
        else interim += t;
      }
      this.interim = interim;
      this.onInterim?.(this.finalText + interim);
    };
    rec.onerror = () => {
      /* 静默失败，回退到剧本模拟 */
    };
    rec.onend = () => {
      this.onFinal?.(this.finalText || this.interim);
    };
    this.recognition = rec;
    try {
      rec.start();
    } catch {
      /* 已在运行中 */
    }
  }

  stopListening(): void {
    try {
      this.recognition?.stop();
    } catch {
      /* 忽略 */
    }
  }

  async transcribe(_audio: Blob): Promise<string> {
    return this.finalText || this.interim;
  }

  async speak(text: string): Promise<void> {
    if (!this.ttsAvailable) {
      await sleep(Math.min(9000, Math.max(1200, text.length * 240)));
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    u.rate = 1;
    u.pitch = 1;
    const voices = window.speechSynthesis.getVoices();
    const zh = voices.find((v) => v.lang.toLowerCase().startsWith('zh'));
    if (zh) u.voice = zh;
    return new Promise<void>((resolve) => {
      this.speakResolve = resolve;
      this.currentUtter = u;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      window.speechSynthesis.speak(u);
    });
  }

  pauseSpeaking(): void {
    if (this.ttsAvailable) window.speechSynthesis.pause();
  }

  resumeSpeaking(): void {
    if (this.ttsAvailable) window.speechSynthesis.resume();
  }

  stopSpeaking(): void {
    if (this.ttsAvailable) window.speechSynthesis.cancel();
    this.currentUtter = null;
    this.speakResolve?.();
    this.speakResolve = null;
  }
}

const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** 工厂：优先浏览器引擎（TTS 真实播报），不可用时回退 Mock */
export function createSpeechProvider(): SpeechProvider {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    return new BrowserSpeechProvider();
  }
  return new MockSpeechProvider();
}

/* ===================== 千问语音引擎（阿里云百炼 · 唯一语音 Provider） ===================== */

export interface SpeechLogEntry {
  model: string;
  module: string;
  status: '成功' | '失败';
  durationMs: number;
  note?: string;
}

export interface QwenSpeechDeps {
  /** 每次调用动态读取最新百炼配置（避免实例持有过期配置） */
  getConfig: () => import('../llm/qwenRealtime').DashScopeCfg | null;
  getAsrModel: () => { modelId: string; displayName: string };
  getTtsModel: () => { modelId: string; displayName: string };
  log: (entry: SpeechLogEntry) => void;
}

export class QwenSpeechProvider implements SpeechProvider {
  readonly name = '千问语音引擎（Qwen3-ASR / Qwen3-TTS Realtime · 阿里云百炼）';
  readonly asrAvailable: boolean;
  readonly ttsAvailable = true;

  private deps: QwenSpeechDeps;
  private recorder: import('../llm/speechClient').MicRecorder | null = null;
  private recorderReady: Promise<void> | null = null;
  private recordStartedAt = 0;
  private player: import('../llm/qwenRealtime').PcmAudioPlayer | null = null;
  private speakResolve: (() => void) | null = null;

  constructor(deps: QwenSpeechDeps) {
    this.deps = deps;
    this.asrAvailable = typeof window !== 'undefined'
      && typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
      && typeof MediaRecorder !== 'undefined';
  }

  startListening(): void {
    this.recorder = null;
    this.recorderReady = (async () => {
      try {
        const { MicRecorder } = await import('../llm/speechClient');
        const rec = new MicRecorder();
        await rec.start();
        this.recorder = rec;
        this.recordStartedAt = performance.now();
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        throw new Error(/权限|permission|denied|NotAllowed/i.test(msg)
          ? '麦克风授权被拒绝：请在浏览器地址栏权限设置中允许麦克风后重试'
          : `麦克风开启失败：${msg}`);
      }
    })();
  }

  stopListening(): void {
    /* 收尾在 stopAndTranscribe */
  }

  async transcribe(_audio: Blob): Promise<string> {
    return '';
  }

  /** 停止录音 → PCM16 16k → Qwen3-ASR-Flash-Realtime WebSocket 转写 */
  async stopAndTranscribe(): Promise<string> {
    const cfg = this.deps.getConfig();
    const model = this.deps.getAsrModel();
    const { validateSpeechConfig, QwenAsrRealtimeAdapter } = await import('../llm/qwenRealtime');
    const invalid = validateSpeechConfig(cfg, { model: model.modelId });
    if (invalid) throw new Error(invalid);
    if (this.recorderReady) {
      await Promise.race([
        this.recorderReady,
        new Promise<never>((_, rej) => window.setTimeout(() => rej(new Error('麦克风初始化超时，请重试并允许麦克风权限')), 3000)),
      ]);
    }
    if (!this.recorder) throw new Error('麦克风录音未就绪（可能未授权或浏览器不支持录音）');
    const rec = this.recorder;
    this.recorder = null;
    this.recorderReady = null;
    const seconds = Math.max(0.1, (performance.now() - this.recordStartedAt) / 1000);
    if (seconds < 0.5) throw new Error('录音过短，请按住语音球多说一会儿');
    const blob = await rec.stop();
    try {
      const r = await QwenAsrRealtimeAdapter.transcribeOnce(cfg!, model.modelId, blob);
      this.deps.log({
        model: model.displayName, module: '天权助手 · 实时语音识别', status: r.text ? '成功' : '失败',
        durationMs: r.durationMs, note: `${seconds.toFixed(1)}s Audio · WS Realtime${r.text ? '' : ' · 空文本'}`,
      });
      if (!r.text) throw new Error('未识别到语音内容，请靠近麦克风重试');
      return r.text;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.deps.log({ model: model.displayName, module: '天权助手 · 实时语音识别', status: '失败', durationMs: 0, note: msg.slice(0, 40) });
      throw e;
    }
  }

  /** Qwen3-TTS-Instruct-Flash-Realtime：WebSocket 合成，PCM 24kHz 流式播放 */
  async speak(text: string): Promise<void> {
    const cfg = this.deps.getConfig();
    const model = this.deps.getTtsModel();
    const { validateSpeechConfig, QwenTtsRealtimeAdapter, PcmAudioPlayer } = await import('../llm/qwenRealtime');
    const invalid = validateSpeechConfig(cfg, { model: model.modelId });
    if (invalid) {
      await new Promise<void>((r) => window.setTimeout(r, Math.min(9000, Math.max(1200, text.length * 240))));
      return;
    }
    this.stopSpeaking();
    this.player = new PcmAudioPlayer();
    const t0 = performance.now();
    try {
      const r = await QwenTtsRealtimeAdapter.speak(cfg!, model.modelId, text, { player: this.player });
      this.deps.log({ model: model.displayName, module: '天权助手 · 实时语音合成', status: '成功', durationMs: r.durationMs, note: `${text.length} 字 · 首包 ${r.firstChunkMs}ms · ${r.audioSec.toFixed(1)}s` });
      /* 等待缓冲队列播完（合成完成 ≠ 播放完成） */
      await new Promise<void>((r2) => window.setTimeout(r2, Math.max(200, r.audioSec * 1000 - (performance.now() - t0)) + 300));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.deps.log({ model: model.displayName, module: '天权助手 · 实时语音合成', status: '失败', durationMs: Math.round(performance.now() - t0), note: msg.slice(0, 40) });
      throw e;
    } finally {
      this.player.close();
      this.player = null;
    }
  }

  pauseSpeaking(): void {
    this.player?.pause();
  }

  resumeSpeaking(): void {
    this.player?.resume();
  }

  stopSpeaking(): void {
    this.player?.stop();
    this.speakResolve?.();
    this.speakResolve = null;
  }
}
