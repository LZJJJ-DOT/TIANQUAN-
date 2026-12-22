import { useEffect, useMemo, useRef, useState } from 'react';
import { BJMAP } from './mapData';

/* 北京 16 区点阵地图：一次性采样 + 点击选区 + 脉冲标注
 * 采样：bbox 预筛 + 射线法 pip（07.5 预览稿验证过的算法）；
 * 渲染：点阵网格，选中区高亮其余降暗；8 处警情标注金环呼吸（rAF+interval 双驱动，绝对时间幂等）。 */

const HOT: [number, number, string][] = [
  [116.455, 39.936, '三里屯'], [116.316, 39.984, '中关村'], [116.46, 39.909, '国贸'], [116.411, 39.914, '王府井'],
  [116.322, 39.895, '北京西站'], [116.361, 39.467, '大兴机场'], [116.474, 39.996, '望京'], [116.287, 39.829, '丽泽'],
];

interface Geo {
  minx: number; maxx: number; miny: number; maxy: number;
  bbox: Map<string, number[]>; rings: { name: string; r: number[][] }[];
}
function precompute(): Geo {
  const xs: number[] = [], ys: number[] = [];
  const bbox = new Map<string, number[]>();
  const rings: { name: string; r: number[][] }[] = [];
  Object.keys(BJMAP).forEach((n) => BJMAP[n].forEach((r) => {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    r.forEach((p) => {
      xs.push(p[0]); ys.push(p[1]);
      if (p[0] < a) a = p[0]; if (p[0] > b) b = p[0];
      if (p[1] < c) c = p[1]; if (p[1] > d) d = p[1];
    });
    bbox.set(n, [Math.min(a, bbox.get(n)?.[0] ?? 1e9), Math.max(b, bbox.get(n)?.[1] ?? -1e9),
      Math.min(c, bbox.get(n)?.[2] ?? 1e9), Math.max(d, bbox.get(n)?.[3] ?? -1e9)]);
    rings.push({ name: n, r });
  }));
  return {
    minx: Math.min(...xs), maxx: Math.max(...xs), miny: Math.min(...ys), maxy: Math.max(...ys),
    bbox, rings,
  };
}
function inRing(x: number, y: number, r: number[][]): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if (((r[i][1] > y) !== (r[j][1] > y)) && (x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0])) c = !c;
  }
  return c;
}

interface Props {
  selected: string | null;
  onSelect: (name: string | null) => void;
  theme: string;
}

export default function DotMap({ selected, onSelect, theme }: Props) {
  const cvRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const geo = useMemo(precompute, []);
  const [hover, setHover] = useState<string | null>(null);
  const whichRef = useRef<((lng: number, lat: number) => string | null) | null>(null);
  const selRef = useRef(selected); selRef.current = selected;
  const hovRef = useRef(hover); hovRef.current = hover;

  /* 布局参数随容器尺寸重算（存 ref 供点击反解） */
  const view = useRef({ s: 1, ox: 0, oy: 0, W: 0, H: 0, pad: 0, dpr: 1 });

  useEffect(() => {
    const cv = cvRef.current, wrap = wrapRef.current;
    if (!cv || !wrap) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const layout = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.max(50, wrap.clientWidth), H = Math.max(50, wrap.clientHeight);
      cv.width = W * dpr; cv.height = H * dpr;
      const pad = 20 * dpr;
      const s = Math.min((W * dpr - 2 * pad) / (geo.maxx - geo.minx), (H * dpr - 2 * pad) / (geo.maxy - geo.miny));
      const ox = (W * dpr - (geo.maxx - geo.minx) * s) / 2, oy = (H * dpr - (geo.maxy - geo.miny) * s) / 2;
      view.current = { s, ox, oy, W: W * dpr, H: H * dpr, pad, dpr };
    };
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(wrap);

    const which = (lng: number, lat: number): string | null => {
      for (const { name, r } of geo.rings) {
        const b = geo.bbox.get(name)!;
        if (lng < b[0] || lng > b[1] || lat < b[2] || lat > b[3]) continue;
        if (inRing(lng, lat, r)) return name;
      }
      return null;
    };
    whichRef.current = which;

    const draw = (now: number) => {
      const { s, ox, oy, W, H, pad, dpr } = view.current;
      const t1 = theme === 't3';
      const sel = selRef.current, hov = hovRef.current;
      ctx.clearRect(0, 0, W, H);
      const step = 6.5 * dpr;
      for (let gy = pad; gy < H - pad; gy += step) {
        for (let gx = pad; gx < W - pad; gx += step) {
          const n = which(geo.minx + (gx - ox) / s, geo.maxy - (gy - oy) / s);
          if (!n) continue;
          const on = n === sel, hv = n === hov;
          if (on) ctx.fillStyle = t1 ? 'rgba(126,150,255,.92)' : 'rgba(29,95,214,.88)';
          else if (hv) ctx.fillStyle = t1 ? 'rgba(126,150,255,.55)' : 'rgba(29,95,214,.5)';
          else if (sel) ctx.fillStyle = t1 ? 'rgba(126,150,255,.13)' : 'rgba(29,95,214,.15)';
          else ctx.fillStyle = t1 ? 'rgba(126,150,255,.3)' : 'rgba(29,95,214,.3)';
          ctx.beginPath();
          ctx.arc(gx, gy, (on ? 2.1 : 1.3) * dpr, 0, 6.2832);
          ctx.fill();
        }
      }
      /* 警情脉冲标注：金环呼吸（绝对时间幂等） */
      const ph = 0.5 + 0.5 * Math.sin(now / 700);
      HOT.forEach(([lng, lat, label]) => {
        const px = ox + (lng - geo.minx) * s, py = oy + (geo.maxy - lat) * s;
        ctx.strokeStyle = t1 ? `rgba(206,200,187,${(0.3 + 0.35 * ph).toFixed(2)})` : `rgba(154,123,69,${(0.35 + 0.4 * ph).toFixed(2)})`;
        ctx.lineWidth = 1.2 * dpr;
        ctx.beginPath(); ctx.arc(px, py, (5.4 + 1.4 * ph) * dpr, 0, 6.2832); ctx.stroke();
        ctx.fillStyle = t1 ? 'rgba(230,224,210,.95)' : 'rgba(154,123,69,.95)';
        ctx.beginPath(); ctx.arc(px, py, 2.4 * dpr, 0, 6.2832); ctx.fill();
        ctx.fillStyle = t1 ? 'rgba(185,194,208,.9)' : 'rgba(66,96,140,.9)';
        ctx.font = `${10 * dpr}px Consolas`;
        ctx.fillText(label, px + 8 * dpr, py + 3 * dpr);
      });
    };
    const raf = (n: number) => { draw(n || performance.now()); requestAnimationFrame(raf); };
    const rafId = requestAnimationFrame(raf);
    const iv = window.setInterval(() => draw(performance.now()), 80);
    return () => { cancelAnimationFrame(rafId); window.clearInterval(iv); ro.disconnect(); };
  }, [geo, theme]);

  const pick = (ev: React.MouseEvent): string | null => {
    const cv = cvRef.current;
    if (!cv || !whichRef.current) return null;
    const rect = cv.getBoundingClientRect();
    const { s, ox, oy, dpr } = view.current;
    const gx = (ev.clientX - rect.left) * dpr, gy = (ev.clientY - rect.top) * dpr;
    return whichRef.current(geo.minx + (gx - ox) / s, geo.maxy - (gy - oy) / s);
  };
  const onClick = (ev: React.MouseEvent) => {
    const n = pick(ev);
    onSelect(n && n !== selected ? n : null);
  };
  const onMove = (ev: React.MouseEvent) => {
    const n = pick(ev);
    if (n !== hover) setHover(n);
  };

  return (
    <div
      ref={wrapRef}
      className={`scr-mapwrap${hover ? ' pick' : ''}`}
      onClick={onClick}
      onMouseMove={onMove}
      onMouseLeave={() => setHover(null)}
    >
      <canvas ref={cvRef} />
    </div>
  );
}
