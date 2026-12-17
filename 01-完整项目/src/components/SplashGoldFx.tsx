import { useEffect, useMemo, useRef, useState } from 'react';
import { mulberry32 } from '../data/rng';

/* 背景图原始尺寸 */
const IMG_W = 1672;
const IMG_H = 941;

/* 各金色元素在原图中的像素坐标（BMP 像素分析结果，勿目测修改） */
const TITLE = { x: 658, y: 254, w: 352, h: 143 }; // 「天权」标题 bbox
const LINE = { cx: 884, cy: 392, w: 250 }; // 标题下方水平光线
const STARS = [
  { x: 76, y: 767 }, { x: 142, y: 734 }, { x: 215, y: 739 }, { x: 301, y: 663 },
  { x: 398, y: 690 }, { x: 481, y: 664 }, { x: 562, y: 631 },
]; // 北斗七星（自柄端起）；第 4 颗即「天权」星
const TIANQUAN = STARS[3];
const SPARKS = [
  { x: 1380, y: 883 }, { x: 368, y: 857 }, { x: 1087, y: 828 }, { x: 1237, y: 790 },
  { x: 1471, y: 809 }, { x: 970, y: 847 }, { x: 1321, y: 734 }, { x: 502, y: 809 },
]; // 底部数据地形金色线条上的粒子闪光点

/**
 * 「天权」启动页金色动态光效层：
 * 呼吸光 / 标题扫光 / 星点闪烁 / 天权星脉冲光环 / 星链流光 /
 * 水平光线光晕（Lens Flare）/ 地形粒子闪光。
 * 全部为绝对定位叠加元素，pointer-events:none，不影响布局与点击进入。
 * 坐标按 cover 映射到当前渲染盒，任意分辨率下与原图对齐。
 */
export default function SplashGoldFx({ exiting }: { exiting: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  /* 测量自身渲染盒（与 .splash-bg 同一 cover 坐标空间） */
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const m = useMemo(() => {
    if (!box.w || !box.h) return null;
    const scale = Math.max(box.w / IMG_W, box.h / IMG_H);
    const ox = (box.w - IMG_W * scale) / 2;
    const oy = (box.h - IMG_H * scale) / 2;
    return {
      X: (x: number) => ox + x * scale,
      Y: (y: number) => oy + y * scale,
      S: (v: number) => v * scale,
    };
  }, [box]);

  /* 随机参数（种子固定，刷新一致；各星不同步） */
  const rnd = useMemo(() => mulberry32(20260920), []);
  const starFx = useMemo(
    () => STARS.map(() => ({ dur: 1.8 + rnd() * 2.2, delay: -rnd() * 4 })),
    [rnd],
  );
  const sparkFx = useMemo(
    () => SPARKS.map(() => ({ dur: 3.5 + rnd() * 3.5, delay: -rnd() * 7 })),
    [rnd],
  );

  if (!m) return <div ref={ref} className={`splash-fx${exiting ? ' splash-fx-out' : ''}`} />;

  const chainPath = `M ${m.X(STARS[0].x).toFixed(1)} ${m.Y(STARS[0].y).toFixed(1)} ${STARS.slice(1)
    .map((s) => `L ${m.X(s.x).toFixed(1)} ${m.Y(s.y).toFixed(1)}`)
    .join(' ')}`;

  return (
    <div ref={ref} className={`splash-fx${exiting ? ' splash-fx-out' : ''}`}>
      {/* 1. 「天权」标题 · 金色呼吸光 */}
      <div
        className="splash-glow splash-title-breathe"
        style={{
          left: m.X(TITLE.x + TITLE.w / 2),
          top: m.Y(TITLE.y + TITLE.h / 2),
          width: m.S(TITLE.w * 1.4),
          height: m.S(TITLE.h * 2.0),
        }}
      />

      {/* 2. 标题 · 金色扫光（每 5.4s 一道柔和高光掠过） */}
      <div
        className="splash-sweep-clip"
        style={{
          left: m.X(TITLE.x) - m.S(TITLE.w * 0.08),
          top: m.Y(TITLE.y) - m.S(TITLE.h * 0.15),
          width: m.S(TITLE.w * 1.16),
          height: m.S(TITLE.h * 1.3),
        }}
      >
        <div className="splash-sweep-band" />
      </div>

      {/* 3. 北斗七星 · 星点闪烁（各自随机周期，不同步） */}
      {STARS.map((s, i) => (
        <div
          key={`st-${i}`}
          className="splash-glow splash-star-twinkle"
          style={{
            left: m.X(s.x),
            top: m.Y(s.y),
            width: m.S(i === 3 ? 58 : 46),
            height: m.S(i === 3 ? 58 : 46),
            animationDuration: `${starFx[i].dur}s`,
            animationDelay: `${starFx[i].delay}s`,
          }}
        />
      ))}

      {/* 4. 天权星（第 4 星）· 脉冲光环 */}
      <div
        className="splash-glow splash-pulse-halo"
        style={{ left: m.X(TIANQUAN.x), top: m.Y(TIANQUAN.y), width: m.S(120), height: m.S(120) }}
      />

      {/* 5. 星链 · 流动光点（一颗小光点沿七星缓慢移动） */}
      <div className="splash-glow splash-chain-spark" style={{ offsetPath: `path('${chainPath}')`, width: m.S(14), height: m.S(14) }} />
      <div
        className="splash-glow splash-chain-spark splash-chain-trail"
        style={{ offsetPath: `path('${chainPath}')`, width: m.S(26), height: m.S(26), animationDelay: '-0.14s' }}
      />

      {/* 6. 水平光线 · 轻微 Lens Flare 动态 */}
      <div
        className="splash-glow splash-flare-streak"
        style={{ left: m.X(LINE.cx), top: m.Y(LINE.cy), width: m.S(LINE.w * 1.9), height: m.S(30) }}
      />
      <div
        className="splash-glow splash-flare-dot"
        style={{ left: m.X(LINE.cx - 118), top: m.Y(LINE.cy), width: m.S(12), height: m.S(12), ['--drift' as string]: `${m.S(12)}px`, animationDuration: '7.6s' }}
      />
      <div
        className="splash-glow splash-flare-dot"
        style={{ left: m.X(LINE.cx + 142), top: m.Y(LINE.cy), width: m.S(18), height: m.S(18), ['--drift' as string]: `${-m.S(16)}px`, animationDuration: '9.2s', animationDelay: '-3s' }}
      />

      {/* 7. 底部数据地形 · 金色粒子闪光 */}
      {SPARKS.map((p, i) => (
        <div
          key={`pk-${i}`}
          className="splash-glow splash-particle"
          style={{
            left: m.X(p.x),
            top: m.Y(p.y),
            width: m.S(7),
            height: m.S(7),
            animationDuration: `${sparkFx[i].dur}s`,
            animationDelay: `${sparkFx[i].delay}s`,
          }}
        />
      ))}
    </div>
  );
}
