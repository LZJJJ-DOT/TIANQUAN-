import { useEffect, useMemo, useRef, useState } from 'react';
import { BJMAP } from './mapData';

/* 北京 16 区点阵地图：热度着色 + 区名标签 + 点击选区 + hover 悬浮卡 + 脉冲标注
 * 采样：bbox 预筛 + 射线法 pip；标签锚点=区内采样点质心（保证落在区内）；
 * 渲染 rAF+interval 双驱动，绝对时间幂等（IAB 隐藏页安全）。 */

const HOT: [number, number, string][] = [
  [116.455, 39.936, '三里屯'], [116.316, 39.984, '中关村'], [116.46, 39.909, '国贸'], [116.411, 39.914, '王府井'],
  [116.322, 39.895, '北京西站'], [116.361, 39.467, '大兴机场'], [116.474, 39.996, '望京'], [116.287, 39.829, '丽泽'],
];

/** 各区态势 mock：按区名 hash 出稳定值（演示数据，全区共享） */
export function districtStat(n: string) {
  let h = 0;
  for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
  const r = (k: number, a: number, b: number) => a + (Math.floor(h / 7 ** k) % (b - a + 1));
  const types = ['电信诈骗 · 纠纷', '纠纷 · 求助', '盗窃 · 纠纷', '聚集 · 扰序'];
  return { alerts: r(1, 8, 58), tasks: r(2, 2, 6), type: types[h % types.length], idx: r(3, 62, 91) };
}

function inRing(x: number, y: number, r: number[][]): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if (((r[i][1] > y) !== (r[j][1] > y)) && (x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0])) c = !c;
  }
  return c;
}
const inDistrict = (x: number, y: number, n: string) => BJMAP[n].some((r) => inRing(x, y, r));

interface Geo {
  minx: number; maxx: number; miny: number; maxy: number;
  bbox: Map<string, number[]>;
  centroid: Map<string, [number, number]>;
  q: Map<string, number>;      // 警情热度 0-1
  hot: string;                 // 今日最热区
  labels: string[];            // 可放标签的区（bbox 足够大）
}
function precompute(): Geo {
  const xs: number[] = [], ys: number[] = [];
  const bbox = new Map<string, number[]>();
  Object.keys(BJMAP).forEach((n) => BJMAP[n].forEach((r) => {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    r.forEach((p) => {
      xs.push(p[0]); ys.push(p[1]);
      if (p[0] < a) a = p[0]; if (p[0] > b) b = p[0];
      if (p[1] < c) c = p[1]; if (p[1] > d) d = p[1];
    });
    bbox.set(n, [Math.min(a, bbox.get(n)?.[0] ?? 1e9), Math.max(b, bbox.get(n)?.[1] ?? -1e9),
      Math.min(c, bbox.get(n)?.[2] ?? 1e9), Math.max(d, bbox.get(n)?.[3] ?? -1e9)]);
  }));
  /* 标签锚点：区内网格采样质心（不落在区内则取最近采样点） */
  const centroid = new Map<string, [number, number]>();
  Object.keys(BJMAP).forEach((n) => {
    const b = bbox.get(n)!;
    const pts: [number, number][] = [];
    const N = 26;
    for (let iy = 0; iy < N; iy++) {
      for (let ix = 0; ix < N; ix++) {
        const x = b[0] + ((b[1] - b[0]) * (ix + 0.5)) / N;
        const y = b[2] + ((b[3] - b[2]) * (iy + 0.5)) / N;
        if (inDistrict(x, y, n)) pts.push([x, y]);
      }
    }
    if (pts.length) {
      const sx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
      const sy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      let c0: [number, number] = [sx, sy];
      if (!inDistrict(c0[0], c0[1], n)) {
        c0 = pts.reduce((a, p) => ((p[0] - sx) ** 2 + (p[1] - sy) ** 2 < (a[0] - sx) ** 2 + (a[1] - sy) ** 2 ? p : a), pts[0]);
      }
      centroid.set(n, c0);
    }
  });
  /* 热度归一 */
  const stats = Object.keys(BJMAP).map((n) => ({ n, a: districtStat(n).alerts }));
  const mn = Math.min(...stats.map((s) => s.a)), mx = Math.max(...stats.map((s) => s.a));
  const q = new Map<string, number>(stats.map((s) => [s.n, (s.a - mn) / Math.max(1, mx - mn)]));
  const hot = stats.reduce((m, s) => (s.a > m.a ? s : m), stats[0]).n;
  /* 中心小城（东城/西城/石景山）放不下标签，只在 hover 呈现 */
  const labels = Object.keys(BJMAP).filter((n) => {
    const b = bbox.get(n)!;
    return (b[1] - b[0]) * (b[3] - b[2]) > 0.012;
  });
  return { minx: Math.min(...xs), maxx: Math.max(...xs), miny: Math.min(...ys), maxy: Math.max(...ys), bbox, centroid, q, hot, labels };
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
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  const selRef = useRef(selected); selRef.current = selected;
  const hovRef = useRef(hover); hovRef.current = hover;
  const whichRef = useRef<((lng: number, lat: number) => string | null) | null>(null);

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
      for (const n of Object.keys(BJMAP)) {
        const b = geo.bbox.get(n)!;
        if (lng < b[0] || lng > b[1] || lat < b[2] || lat > b[3]) continue;
        if (inDistrict(lng, lat, n)) return n;
      }
      return null;
    };
    whichRef.current = which;

    const draw = (now: number) => {
      const { s, ox, oy, W, H, pad, dpr } = view.current;
      const t1 = theme === 't3';
      const BLUE = t1 ? '126,150,255' : '29,95,214';
      const WARM = t1 ? '206,200,187' : '154,123,69';
      const sel = selRef.current, hov = hovRef.current, hot = geo.hot;
      ctx.clearRect(0, 0, W, H);

      /* 点阵：热度着色（alpha/点径随热度）+ 选中覆盖 + hover 增亮 */
      const step = 6.5 * dpr;
      for (let gy = pad; gy < H - pad; gy += step) {
        for (let gx = pad; gx < W - pad; gx += step) {
          const n = which(geo.minx + (gx - ox) / s, geo.maxy - (gy - oy) / s);
          if (!n) continue;
          const hq = geo.q.get(n) ?? 0;
          const on = n === sel;
          const isHot = n === hot;
          let fill: string;
          let rad: number;
          if (on) {
            fill = `rgba(${BLUE},.9)`;
            rad = 2.2 * dpr;
          } else {
            const a = hov === n ? 0.72 : 0.15 + 0.55 * hq;
            fill = isHot ? `rgba(${WARM},${a})` : `rgba(${BLUE},${a})`;
            rad = (1.02 + 0.85 * hq) * dpr;
          }
          ctx.fillStyle = fill;
          ctx.beginPath();
          ctx.arc(gx, gy, rad, 0, 6.2832);
          ctx.fill();
        }
      }

      /* 标签碰撞盒：先到先得，后画的文字与已放文字相交则跳过（防文字互相遮挡） */
      const rects: number[][] = [];
      const clash = (x: number, y: number, w: number, h: number) =>
        rects.some((r) => x < r[0] + r[2] + 2 * dpr && x + w + 2 * dpr > r[0] && y < r[1] + r[3] && y + h > r[1]);

      /* 区名 + 接报数标签（大区才放，锚点=区内质心；与其他标签重叠则跳过） */
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const halo = t1 ? 'rgba(8,9,12,.62)' : 'rgba(255,255,255,.72)';
      const nameC = t1 ? 'rgba(200,209,222,.92)' : 'rgba(64,86,118,.92)';
      geo.labels.forEach((n) => {
        const c = geo.centroid.get(n);
        if (!c) return;
        const px = ox + (c[0] - geo.minx) * s;
        const py = oy + (geo.maxy - c[1]) * s + 8 * dpr;
        const nm = n.replace(/区$/, '');
        const cnt = String(districtStat(n).alerts);
        ctx.font = `${9.5 * dpr}px Consolas`;
        const w1 = ctx.measureText(nm).width;
        ctx.font = `600 ${10 * dpr}px Consolas`;
        const w2 = ctx.measureText(cnt).width;
        const gap = 4 * dpr;
        const x0 = px - (w1 + gap + w2) / 2;
        if (clash(x0, py - 5 * dpr, w1 + gap + w2, 10 * dpr)) return;
        rects.push([x0, py - 5 * dpr, w1 + gap + w2, 10 * dpr]);
        ctx.lineWidth = 3 * dpr;
        ctx.strokeStyle = halo;
        ctx.strokeText(nm, x0, py);
        ctx.strokeText(cnt, x0 + w1 + gap, py);
        ctx.fillStyle = n === sel ? (t1 ? '#F5F7FA' : '#16324F') : nameC;
        ctx.fillText(nm, x0, py);
        ctx.fillStyle = n === geo.hot ? `rgba(${WARM},.95)` : `rgba(${BLUE},.92)`;
        ctx.fillText(cnt, x0 + w1 + gap, py);
      });

      /* 警情脉冲标注：金环呼吸（绝对时间幂等）；文字与已放标签重叠则只留环点 */
      const ph = 0.5 + 0.5 * Math.sin(now / 700);
      HOT.forEach(([lng, lat, label]) => {
        const px = ox + (lng - geo.minx) * s, py = oy + (geo.maxy - lat) * s;
        ctx.strokeStyle = t1 ? `rgba(206,200,187,${(0.3 + 0.35 * ph).toFixed(2)})` : `rgba(154,123,69,${(0.35 + 0.4 * ph).toFixed(2)})`;
        ctx.lineWidth = 1.2 * dpr;
        ctx.beginPath(); ctx.arc(px, py, (5.4 + 1.4 * ph) * dpr, 0, 6.2832); ctx.stroke();
        ctx.fillStyle = t1 ? 'rgba(230,224,210,.95)' : 'rgba(154,123,69,.95)';
        ctx.beginPath(); ctx.arc(px, py, 2.4 * dpr, 0, 6.2832); ctx.fill();
        ctx.font = `${9.5 * dpr}px Consolas`;
        const tw = ctx.measureText(label).width;
        const tx = px + 7 * dpr, ty = py + 3 * dpr;
        if (clash(tx, ty - 4.5 * dpr, tw, 9 * dpr)) return;
        rects.push([tx, ty - 4.5 * dpr, tw, 9 * dpr]);
        ctx.fillStyle = t1 ? 'rgba(185,194,208,.9)' : 'rgba(66,96,140,.9)';
        ctx.fillText(label, tx, ty);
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
  const onMove = (ev: React.MouseEvent) => {
    const wrap = wrapRef.current;
    if (wrap) {
      const r = wrap.getBoundingClientRect();
      setTip({ x: ev.clientX - r.left, y: ev.clientY - r.top });
    }
    const n = pick(ev);
    if (n !== hover) setHover(n);
  };

  const hoverStat = hover ? districtStat(hover) : null;

  return (
    <div
      ref={wrapRef}
      className={`scr-mapwrap${hover ? ' pick' : ''}`}
      onClick={(ev) => { const n = pick(ev); onSelect(n && n !== selected ? n : null); }}
      onMouseMove={onMove}
      onMouseLeave={() => { setHover(null); setTip(null); }}
    >
      <canvas ref={cvRef} />
      {hover && hoverStat && tip && (
        <div
          className="scr-tip"
          style={{
            left: Math.min(tip.x + 14, (wrapRef.current?.clientWidth ?? 400) - 170),
            top: Math.max(6, tip.y - 64),
          }}
        >
          <b>{hover}</b>
          <div>接报 <span>{hoverStat.alerts}</span> · 任务 <span>{hoverStat.tasks}</span> · 指数 <span>{hoverStat.idx}</span></div>
          <div className="t">{hoverStat.type}</div>
        </div>
      )}
    </div>
  );
}
