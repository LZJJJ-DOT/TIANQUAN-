import { createContext, useContext, useEffect, useRef, useState } from 'react';

export interface PlaybackApi {
  paused: boolean;
  speed: number;
  instant: boolean;
  confirmed: boolean;
  decomposeStep: number;
  emit: (action: string, payload?: unknown) => void;
}

export const PlaybackCtx = createContext<PlaybackApi>({
  paused: false,
  speed: 1,
  instant: false,
  confirmed: false,
  decomposeStep: -1,
  emit: () => {},
});

export const usePlayback = () => useContext(PlaybackCtx);

/** 卡片内部步骤动画：逐个点亮，支持暂停/倍速/瞬时完成 */
export function useCardSteps(total: number, stepMs: number) {
  const { paused, speed, instant } = usePlayback();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (instant) return;
    if (paused) return;
    if (step >= total) return;
    const t = window.setTimeout(() => setStep((s) => Math.min(total, s + 1)), stepMs / speed);
    return () => window.clearTimeout(t);
  }, [step, paused, speed, total, stepMs, instant]);

  const done = instant || step >= total;
  const cur = done ? total : step;
  return { step: cur, done, pct: Math.round(((instant ? total : step) / Math.max(1, total)) * 100) };
}
