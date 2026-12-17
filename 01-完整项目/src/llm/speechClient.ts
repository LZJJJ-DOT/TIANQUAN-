/**
 * 浏览器音频工具（千问语音 Adapter 层共用）
 *  - toWav16k：任意浏览器录音（webm/opus…）→ 16kHz 单声道 WAV(PCM16)
 *  - MicRecorder：麦克风录音 → Blob
 *
 * 历史说明：智谱语音接口（/audio/asr、/audio/speech 等）已按架构要求全部移除，
 * 天权语音能力唯一 Provider 为阿里云百炼（见 ./qwenRealtime.ts）。
 */

/** 任意浏览器录音格式 → 解码并重采样为 16kHz 单声道，编码 WAV(PCM16) */
export async function toWav16k(input: Blob): Promise<Blob> {
  const raw = await input.arrayBuffer();
  const AC: typeof AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const decodeCtx = new AC();
  let buffer: AudioBuffer;
  try {
    buffer = await decodeCtx.decodeAudioData(raw.slice(0));
  } finally {
    void decodeCtx.close();
  }
  const target = 16000;
  const length = Math.max(1, Math.ceil(buffer.duration * target));
  const OfflineAC: typeof OfflineAudioContext = window.OfflineAudioContext
    || (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  const offline = new OfflineAC(1, length, target);
  const src = offline.createBufferSource();
  src.buffer = buffer;
  src.connect(offline.destination);
  src.start();
  const resampled = await offline.startRendering();
  const samples = resampled.getChannelData(0);

  const bytes = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) bytes.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  bytes.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  bytes.setUint32(16, 16, true);
  bytes.setUint16(20, 1, true);
  bytes.setUint16(22, 1, true);
  bytes.setUint32(24, target, true);
  bytes.setUint32(28, target * 2, true);
  bytes.setUint16(32, 2, true);
  bytes.setUint16(34, 16, true);
  writeStr(36, 'data');
  bytes.setUint32(40, samples.length * 2, true);
  let off = 44;
  for (let i = 0; i < samples.length; i++, off += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    bytes.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([bytes.buffer], { type: 'audio/wav' });
}

/** 麦克风录音器：start 打开麦克风采 chunk，stop 汇总为 Blob */
export class MicRecorder {
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private stopped: Promise<Blob> | null = null;

  static supported(): boolean {
    return typeof window !== 'undefined'
      && typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
      && typeof MediaRecorder !== 'undefined';
  }

  async start(): Promise<void> {
    if (!MicRecorder.supported()) throw new Error('当前浏览器不支持麦克风录音（MediaRecorder）');
    this.chunks = [];
    this.stopped = null;
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    });
    this.recorder = new MediaRecorder(this.stream);
    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    this.recorder.start(400);
  }

  stop(): Promise<Blob> {
    const r = this.recorder;
    if (!r) return Promise.resolve(new Blob(this.chunks));
    if (this.stopped) return this.stopped;
    this.stopped = new Promise<Blob>((resolve) => {
      r.onstop = () => {
        this.stream?.getTracks().forEach((t) => t.stop());
        resolve(new Blob(this.chunks, { type: this.chunks[0]?.type || 'audio/webm' }));
      };
      try {
        r.stop();
      } catch {
        this.stream?.getTracks().forEach((t) => t.stop());
        resolve(new Blob(this.chunks));
      }
    });
    return this.stopped;
  }

  cancel(): void {
    try {
      this.recorder?.stop();
    } catch {
      /* 忽略 */
    }
    this.stream?.getTracks().forEach((t) => t.stop());
  }
}
