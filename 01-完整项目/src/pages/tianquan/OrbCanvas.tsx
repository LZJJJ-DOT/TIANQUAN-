import { useEffect, useRef } from 'react';
import { drawOrb, frameAmp, frameSpd, mkPts, vol, type OrbSignal } from './orb';

interface Props {
  /** mic = 迷你球（大点径/高转速）；bg = 背景大球（淡） */
  variant: 'bg' | 'mic';
  /** 可变信号（ref 直读，不触发 React 重渲染） */
  sigRef: { current: OrbSignal };
  /** 主题 t1/t3 */
  themeRef: { current: string };
}

const PTS_BG = mkPts(1500, 620);
const PTS_MIC = mkPts(340, 0);

/** 点云光球 canvas：rAF + setInterval(33) 双驱动，绝对时间幂等计算（IAB 隐藏页安全） */
export default function OrbCanvas({ variant, sigRef, themeRef }: Props) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const S = cv.width;
    const mic = variant === 'mic';

    let lastPaint = 0;
    const frame = (now: number) => {
      const n = now || performance.now();
      const v = vol(n, sigRef.current);
      /* 空闲降频：非剧场/非收音/非说话 且音量近零 → ~15fps（画绝对时间幂等，降频不影响正确性；
         剧场/收音/说话全速 30fps+，是页面常驻 GPU 开销的大头 */
      const s = sigRef.current;
      const active = s.theater || s.listening || s.speaking || v > 0.02;
      if (!active && n - lastPaint < 66) return;
      lastPaint = n;
      if (mic) {
        drawOrb(ctx, PTS_MIC, S, n, 0.17 + 0.09 * ((Math.sin(n / 1000 * 0.5) + 1) / 2) + v * 0.2,
          1.7 + v * 1.2, S / 2, S / 2, S * 0.35, 2.3, 1.3, themeRef.current);
      } else {
        drawOrb(ctx, PTS_BG, S, n, frameAmp(n, v), frameSpd(v), S / 2, S * 0.44, S * 0.3, 1.74, 1, themeRef.current);
      }
    };
    const raf = (n: number) => { frame(n); requestAnimationFrame(raf); };
    const rafId = requestAnimationFrame(raf);
    const iv = window.setInterval(() => frame(performance.now()), 33);
    return () => { cancelAnimationFrame(rafId); window.clearInterval(iv); };
  }, [variant, sigRef, themeRef]);

  return <canvas ref={ref} width={variant === 'mic' ? 480 : 1000} height={variant === 'mic' ? 480 : 1000} />;
}
