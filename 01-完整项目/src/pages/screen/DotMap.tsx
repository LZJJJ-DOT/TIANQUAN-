import { useEffect, useMemo, useRef, useState } from 'react';
import { BJMAP } from './mapData';

/* 北京 16 区点阵地图：热度着色 + 区名标签 + 点击 zoom-in 聚焦 + 拖拽平移 + hover 悬浮卡
 * 相机模型：screen = (world - c)·z + c + pan（c=聚焦质心 canvas 基准坐标）；
 * 所有绘制尺寸 ÷z → 缩放时点径/字号屏幕尺寸恒定、密度增加（真放大感）；
 * 网格步长 ÷√z → 点数 ×z；非选中区透明度随 zoom 进度压暗（周围虚化）；
 * rAF+interval 双驱动 + 绝对时间幂等（IAB 隐藏页安全）+ 脏检查（静止不重绘）。
 * 性能：区属用栅格查表（Int16Array，构建期一次 PIP 代替每帧每点射线法）；
 * 点阵按区分组批绘（每区一次 fill）；描边 Path2D 按 sel/尺寸缓存。 */
const NAMES = Object.keys(BJMAP);
const NAME_IDX = new Map(NAMES.map((n, i) => [n, i]));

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
  q: Map<string, number>;
  hot: string;
  labels: string[];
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
  const stats = Object.keys(BJMAP).map((n) => ({ n, a: districtStat(n).alerts }));
  const mn = Math.min(...stats.map((s) => s.a)), mx = Math.max(...stats.map((s) => s.a));
  const q = new Map<string, number>(stats.map((s) => [s.n, (s.a - mn) / Math.max(1, mx - mn)]));
  const hot = stats.reduce((m, s) => (s.a > m.a ? s : m), stats[0]).n;
  const labels = Object.keys(BJMAP).filter((n) => {
    const b = bbox.get(n)!;
    return (b[1] - b[0]) * (b[3] - b[2]) > 0.012;
  });
  return { minx: Math.min(...xs), maxx: Math.max(...xs), miny: Math.min(...ys), maxy: Math.max(...ys), bbox, centroid, q, hot, labels };
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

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
  const view = useRef({ s: 1, ox: 0, oy: 0, W: 0, H: 0, pad: 0, dpr: 1 });
  /* 相机：z 当前缩放 / z0 动画起点 / t0 起始时刻 / c 聚焦锚点(canvas 基准) / pan 拖拽偏移 */
  const cam = useRef({ z: 1, z0: 1, t0: -1e9, cx: 0, cy: 0, px: 0, py: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  /* 选中区的边 key 集（全顶点数据下邻区共用边逐点一致）：
   * 画邻区灰线时跳过这些边——选中边界处只留一根纯蓝线，无灰线抗锯齿边缘透出 */
  const selEdgeSet = useMemo(() => {
    const s = new Set<string>();
    const key = (a: number[], b: number[]) =>
      `${Math.min(a[0], b[0])},${Math.min(a[1], b[1])}|${Math.max(a[0], b[0])},${Math.max(a[1], b[1])}`;
    (selected ? BJMAP[selected] : []).forEach((r: number[][]) => {
      for (let i = 0; i < r.length - 1; i++) s.add(key(r[i], r[i + 1]));
    });
    return s;
  }, [selected]);
  const selEdgeRef = useRef(selEdgeSet); selEdgeRef.current = selEdgeSet;
  const dirtyRef = useRef(true); // 脏检查：静止时 rAF/interval 空转跳过整帧重绘
  const rasterRef = useRef<{ cell: number; cols: number; rows: number; data: Int16Array } | null>(null); // 区属栅格查表
  const outlineRef = useRef<{ nb: Path2D; selP: Path2D | null } | null>(null); // 区界描边路径缓存（sel/尺寸变化时作废）

  /* 选中变化 → 重定相机目标（zoom-in 到质心 / zoom-out 回全域），重置拖拽；描边缓存作废 */
  useEffect(() => {
    const c = cam.current;
    const { s, ox, oy } = view.current;
    dirtyRef.current = true;
    outlineRef.current = null;
    c.z0 = c.z;
    c.t0 = performance.now();
    c.px = 0; c.py = 0;
    if (selected) {
      const g = geo.centroid.get(selected);
      if (g) {
        c.cx = ox + (g[0] - geo.minx) * s;
        c.cy = oy + (geo.maxy - g[1]) * s;
      }
    }
  }, [selected, geo]);

  useEffect(() => {
    const cv = cvRef.current, wrap = wrapRef.current;
    if (!cv || !wrap) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const which = (lng: number, lat: number): string | null => {
      for (const n of Object.keys(BJMAP)) {
        const b = geo.bbox.get(n)!;
        if (lng < b[0] || lng > b[1] || lat < b[2] || lat > b[3]) continue;
        if (inDistrict(lng, lat, n)) return n;
      }
      return null;
    };
    whichRef.current = which;

    /* 区属栅格：canvas 基准坐标 → 区序号（Int16Array，0=无区）。
     * 构建期一次性 PIP（~几万格，一次性数十 ms），换每帧每点 O(1) 查表 */
    const buildRaster = () => {
      const { s, ox, oy, W, H, dpr } = view.current;
      const cell = Math.max(2, Math.round(2 * dpr));
      const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
      const data = new Int16Array(cols * rows);
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const n = which(geo.minx + ((i + 0.5) * cell - ox) / s, geo.maxy - ((j + 0.5) * cell - oy) / s);
          if (n) data[j * cols + i] = NAME_IDX.get(n)! + 1;
        }
      }
      rasterRef.current = { cell, cols, rows, data };
    };
    const layout = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.max(50, wrap.clientWidth), H = Math.max(50, wrap.clientHeight);
      cv.width = W * dpr; cv.height = H * dpr;
      const pad = 20 * dpr;
      const s = Math.min((W * dpr - 2 * pad) / (geo.maxx - geo.minx), (H * dpr - 2 * pad) / (geo.maxy - geo.miny));
      const ox = (W * dpr - (geo.maxx - geo.minx) * s) / 2, oy = (H * dpr - (geo.maxy - geo.miny) * s) / 2;
      view.current = { s, ox, oy, W: W * dpr, H: H * dpr, pad, dpr };
      dirtyRef.current = true;
      outlineRef.current = null; // 尺寸变化 → 描边路径缓存作废
      buildRaster();
    };
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(wrap);

    const draw = (now: number) => {
      /* 脏检查：zoom 动画窗口(650ms+缓冲)或交互标记后才重绘，静止时零开销 */
      if (now - cam.current.t0 < 700) dirtyRef.current = true;
      if (!dirtyRef.current) return;
      dirtyRef.current = false;
      const { s, ox, oy, W, H, pad, dpr } = view.current;
      const t1 = theme !== 't3'; // = 曜石·蓝焰（暗）主题：亮色系点阵/白字；此前极性写反导致全套颜色颠倒
      const BLUE = t1 ? '126,150,255' : '29,95,214';
      const WARM = t1 ? '206,200,187' : '154,123,69';
      const sel = selRef.current, hov = hovRef.current, hot = geo.hot;

      /* 缩放动画推进（绝对时间幂等） */
      const c = cam.current;
      const tgt = sel ? 2.4 : 1;
      const e = easeOut(Math.max(0, Math.min(1, (now - c.t0) / 650)));
      c.z = c.z0 + (tgt - c.z0) * e;
      const z = c.z;
      const dim = 1 - 0.62 * e * (sel ? 1 : 0); // 周围虚化（压暗）

      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.translate(c.cx + c.px, c.cy + c.py);
      ctx.scale(z, z);
      ctx.translate(-c.cx, -c.cy);
      const K = (v: number) => v / z; // 尺寸补偿：屏幕尺寸恒定

      /* 点阵：区属栅格 O(1) 查表（替代每点射线法）+ 按区分组批绘（每区一次 fill）*/
      const step = (6.5 * dpr) / Math.sqrt(z);
      const R = rasterRef.current;
      if (R) {
        const { cell, cols, rows, data } = R;
        const N = NAMES.length;
        const rads = new Float32Array(N);
        const fills = new Array<string>(N);
        for (let i = 0; i < N; i++) {
          const n = NAMES[i];
          if (n === sel) { rads[i] = K(2.2 * dpr); fills[i] = `rgba(${BLUE},.9)`; continue; }
          const hq = geo.q.get(n) ?? 0;
          const a = (hov === n ? 0.72 : 0.15 + 0.55 * hq) * dim;
          fills[i] = n === hot ? `rgba(${WARM},${a.toFixed(3)})` : `rgba(${BLUE},${a.toFixed(3)})`;
          rads[i] = K((1.02 + 0.85 * hq) * dpr);
        }
        const paths = new Array<Path2D | undefined>(N);
        for (let gy = pad; gy < H - pad; gy += step) {
          const row = Math.min(rows - 1, (gy / cell) | 0) * cols;
          for (let gx = pad; gx < W - pad; gx += step) {
            const code = data[row + Math.min(cols - 1, (gx / cell) | 0)];
            if (!code) continue;
            const ci = code - 1;
            const rr = rads[ci];
            let p = paths[ci];
            if (!p) p = paths[ci] = new Path2D();
            p.moveTo(gx + rr, gy);
            p.arc(gx, gy, rr, 0, 6.2832);
          }
        }
        for (let i = 0; i < N; i++) {
          const p = paths[i];
          if (p) { ctx.fillStyle = fills[i]; ctx.fill(p); }
        }
      }

      /* 区界线性描边：zoom 后渐显（邻区单 stroke 合并，选中区压蓝实线）
       * mapData 全顶点数据（邻区共用边界逐点一致），描边天然完全贴合；
       * Path2D 缓存（sel/尺寸变化时作废），每帧只 stroke 不重建几何/字符串 key */
      const oa = Math.min(1, Math.max(0, (z - 1.15) / 0.9)); // z 1.15→2.05 渐显
      if (oa > 0.01) {
        const EDGE = t1 ? '157,176,208' : '96,116,150';
        let O = outlineRef.current;
        if (!O) {
          const nb = new Path2D();
          const selE = selEdgeRef.current;
          NAMES.forEach((n) => {
            if (n === sel) return;
            BJMAP[n].forEach((r) => {
              for (let i = 0; i < r.length - 1; i++) {
                const a = r[i], b = r[i + 1];
                if (selE.has(`${Math.min(a[0], b[0])},${Math.min(a[1], b[1])}|${Math.max(a[0], b[0])},${Math.max(a[1], b[1])}`)) continue;
                nb.moveTo(ox + (a[0] - geo.minx) * s, oy + (geo.maxy - a[1]) * s);
                nb.lineTo(ox + (b[0] - geo.minx) * s, oy + (geo.maxy - b[1]) * s);
              }
            });
          });
          const selP = new Path2D();
          if (sel) {
            BJMAP[sel].forEach((r) => {
              r.forEach((p, i) => {
                const x = ox + (p[0] - geo.minx) * s;
                const y = oy + (geo.maxy - p[1]) * s;
                if (i === 0) selP.moveTo(x, y);
                else selP.lineTo(x, y);
              });
              selP.closePath();
            });
          }
          O = outlineRef.current = { nb, selP };
        }
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(${EDGE},${(0.45 * oa).toFixed(3)})`;
        ctx.lineWidth = K(1.1 * dpr);
        ctx.stroke(O.nb);
        if (sel && O.selP) {
          ctx.strokeStyle = `rgba(${BLUE},${(0.92 * oa).toFixed(3)})`;
          ctx.lineWidth = K(1.5 * dpr);
          ctx.stroke(O.selP);
        }
      }

      /* 区名标签：不描边、不带数字；T1 白字 / T3 深灰字；zoom 1→1.35 整体渐隐
       * （聚焦卡已示区名，放大后由区界描边承担定位，图面更净） */
      const la = Math.max(0, 1 - (z - 1) / 0.35);
      const rects: number[][] = [];
      const clash = (x: number, y: number, w: number, h: number) =>
        rects.some((r) => x < r[0] + r[2] + 2 * dpr / z && x + w + 2 * dpr / z > r[0] && y < r[1] + r[3] && y + h > r[1]);
      geo.labels.forEach((n) => {
        if (la <= 0) return;
        const g = geo.centroid.get(n);
        if (!g) return;
        const px = ox + (g[0] - geo.minx) * s;
        const py = oy + (geo.maxy - g[1]) * s + 8 * dpr / z;
        const nm = n.replace(/区$/, '');
        ctx.font = `600 ${K(10 * dpr)}px Consolas`;
        const w1 = ctx.measureText(nm).width;
        const x0 = px - w1 / 2;
        if (clash(x0, py - K(5 * dpr), w1, K(10 * dpr))) return;
        rects.push([x0, py - K(5 * dpr), w1, K(10 * dpr)]);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.globalAlpha = la;
        ctx.fillStyle = t1 ? '#FFFFFF' : '#3E4E63'; // T1 白字 / T3 深灰字，均无描边
        ctx.fillText(nm, x0, py);
        ctx.globalAlpha = 1;
      });

      ctx.restore();
    };
    const raf = (n: number) => { draw(n || performance.now()); requestAnimationFrame(raf); };
    const rafId = requestAnimationFrame(raf);
    const iv = window.setInterval(() => draw(performance.now()), 80);
    return () => { cancelAnimationFrame(rafId); window.clearInterval(iv); ro.disconnect(); };
  }, [geo, theme]);

  /* 屏幕坐标 → 地理（含缩放/平移反解） */
  const pick = (ev: React.MouseEvent): string | null => {
    const cv = cvRef.current;
    if (!cv || !whichRef.current) return null;
    const rect = cv.getBoundingClientRect();
    const { s, ox, oy, dpr } = view.current;
    const c = cam.current;
    const gx = c.cx + ((ev.clientX - rect.left) * dpr - c.cx - c.px) / c.z;
    const gy = c.cy + ((ev.clientY - rect.top) * dpr - c.cy - c.py) / c.z;
    return whichRef.current(geo.minx + (gx - ox) / s, geo.maxy - (gy - oy) / s);
  };

  /* hover 增亮需要重绘 */
  useEffect(() => { dirtyRef.current = true; }, [hover]);

  /* 拖拽平移（松手位移 <4px 视为点击） */
  const lastMoved = useRef(0);
  useEffect(() => {
    const move = (ev: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const { W, H, dpr } = view.current;
      const c = cam.current;
      d.moved += Math.abs(ev.movementX) + Math.abs(ev.movementY);
      dirtyRef.current = true;
      c.px = Math.max(-W * 0.48, Math.min(W * 0.48, d.px + (ev.clientX - d.x) * dpr));
      c.py = Math.max(-H * 0.48, Math.min(H * 0.48, d.py + (ev.clientY - d.y) * dpr));
    };
    const up = () => {
      lastMoved.current = drag.current?.moved ?? 0;
      drag.current = null;
      setDragging(false);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, []);

  const onDown = (ev: React.PointerEvent) => {
    drag.current = { x: ev.clientX, y: ev.clientY, px: cam.current.px, py: cam.current.py, moved: 0 };
    setDragging(true);
  };
  const onClick = (ev: React.MouseEvent) => {
    if (lastMoved.current > 4) { lastMoved.current = 0; return; }
    const n = pick(ev);
    onSelect(n && n !== selected ? n : null);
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
      className={`scr-mapwrap${dragging ? ' dragging' : hover ? ' pick' : ''}`}
      onClick={onClick}
      onPointerDown={onDown}
      onMouseMove={onMove}
      onMouseLeave={() => { setHover(null); setTip(null); }}
    >
      <canvas ref={cvRef} />
      {hover && hoverStat && tip && !dragging && (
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
