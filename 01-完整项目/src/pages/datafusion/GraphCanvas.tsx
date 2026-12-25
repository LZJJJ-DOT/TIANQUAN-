/**
 * 图谱小画布 · C2-⑤图谱模式（参考情报图谱形态的克制实现）
 * - 手写力导向仿真（零依赖）：斥力 + 边弹簧 + 向心重力，两跳封顶
 * - 交互：拖节点 / 滚轮缩放（光标锚点）/ 空白平移；点折叠案件（灰虚线环）=展开同案人（真实查询），
 *   点已展开案件=收起
 * - rAF + setInterval 双驱动（IAB 隐藏页 rAF 冻结坑），12ms 时间闸去重
 */
import { useEffect, useRef } from 'react';

export interface GNode {
  id: string; kind: 'person' | 'case' | 'vehicle' | 'alarm' | 'pass';
  label: string; sub?: string; hop: number;
  collapsed?: boolean; loading?: boolean; hop2Count?: number;
}
export interface GEdge { from: string; to: string; label: string }

const GLYPH: Record<GNode['kind'], string> = { person: '人', case: '案', vehicle: '车', alarm: '警', pass: '卡' };
const CASE_COLOR = '#E0A458';
const PASS_COLOR = '#3FA98F';

export default function GraphCanvas({ nodes, edges, centerId, onToggle }: {
  nodes: GNode[]; edges: GEdge[]; centerId: string;
  onToggle: (nodeId: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const cvsRef = useRef<HTMLCanvasElement>(null);
  const layout = useRef<Map<string, { x: number; y: number; vx: number; vy: number; fixed?: boolean }>>(new Map());
  const dataRef = useRef({ nodes, edges, centerId });
  dataRef.current = { nodes, edges, centerId };
  const view = useRef({ zoom: 1, panX: 0, panY: 0 });
  const alpha = useRef(1);
  const drag = useRef<{ id?: string; pan?: boolean; lx: number; ly: number; moved: number } | null>(null);
  const size = useRef({ w: 760, h: 380, dpr: 1 });

  /* 布局表与节点集合同步：新节点在父节点附近出生 */
  useEffect(() => {
    const L = layout.current;
    const ids = new Set(nodes.map((n) => n.id));
    for (const id of [...L.keys()]) if (!ids.has(id)) L.delete(id);
    for (const n of nodes) {
      if (L.has(n.id)) continue;
      const pe = edges.find((e) => e.to === n.id);
      const p = pe ? L.get(pe.from) : undefined;
      const ang = Math.random() * Math.PI * 2;
      const bx = p ? p.x + Math.cos(ang) * 26 : size.current.w / 2;
      const by = p ? p.y + Math.sin(ang) * 26 : size.current.h / 2;
      L.set(n.id, { x: bx, y: by, vx: 0, vy: 0 });
    }
    alpha.current = 1;
    /* dev 测试接缝：布局坐标直读（IAB 自动化用，生产无副作用） */
    if (import.meta.env.DEV) {
      (window as unknown as { __graphLayout?: unknown }).__graphLayout = L;
      (window as unknown as { __graphData?: unknown }).__graphData = () => dataRef.current;
    }
  }, [nodes, edges]);

  /* 主循环：物理 + 渲染（双驱动） */
  useEffect(() => {
    const cvs = cvsRef.current!;
    const wrap = wrapRef.current!;
    const ctx = cvs.getContext('2d')!;
    const rootEl = document.querySelector('.tqa-root');
    let raf = 0; let iv = 0; let last = 0; let dead = false;

    const resize = () => {
      const w = wrap.clientWidth || 760; const h = 380;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      size.current = { w, h, dpr };
      cvs.width = w * dpr; cvs.height = h * dpr;
      cvs.style.width = `${w}px`; cvs.style.height = `${h}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const theme = () => {
      const cs = getComputedStyle(rootEl!);
      return {
        txt: cs.getPropertyValue('--txt').trim() || '#E7ECF4',
        dim: cs.getPropertyValue('--dim').trim() || '#66707F',
        brand: cs.getPropertyValue('--brand').trim() || '#4D6BFE',
        ok: cs.getPropertyValue('--ok').trim() || '#5FBF9B',
        dim2: cs.getPropertyValue('--dim').trim() || '#66707F',
        ln: cs.getPropertyValue('--embedLn').trim() || 'rgba(255,255,255,.1)',
        bg: cs.getPropertyValue('--embedBg').trim() || 'rgba(255,255,255,.045)',
      };
    };

    const radius = (k: GNode['kind'], hop: number) => (hop === 0 ? 21 : hop === 1 ? 15 : 12);
    const colorOf = (k: GNode['kind'], t: ReturnType<typeof theme>) =>
      k === 'person' ? t.brand : k === 'case' ? CASE_COLOR : k === 'vehicle' ? t.ok : k === 'pass' ? PASS_COLOR : t.dim2;

    const step = (now: number) => {
      if (dead) return;
      if (now - last < 12) return; // rAF/interval 双驱动去重
      const dt = Math.min(2.4, (now - last) / 16);
      last = now;
      const { nodes: ns, edges: es, centerId: cid } = dataRef.current;
      const L = layout.current;
      const t = theme();
      const a = alpha.current;

      /* ── 物理 ── */
      if (a > 0.02 || drag.current) {
        const arr = ns.map((n) => ({ n, l: L.get(n.id)! })).filter((x) => x.l);
        for (let i = 0; i < arr.length; i++) {
          for (let j = i + 1; j < arr.length; j++) {
            const A = arr[i].l, B = arr[j].l;
            let dx = B.x - A.x, dy = B.y - A.y;
            const d2 = dx * dx + dy * dy || 1;
            const d = Math.sqrt(d2);
            const f = Math.min(2600 / d2, 2.4) * a;
            dx /= d; dy /= d;
            A.vx -= dx * f; A.vy -= dy * f;
            B.vx += dx * f; B.vy += dy * f;
          }
        }
        for (const e of es) {
          const A = L.get(e.from), B = L.get(e.to);
          if (!A || !B) continue;
          const rest = (e.from === cid || e.to === cid) ? 128 : 96;
          let dx = B.x - A.x, dy = B.y - A.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const f = (d - rest) * 0.05 * a;
          dx /= d; dy /= d;
          A.vx += dx * f; A.vy += dy * f;
          B.vx -= dx * f; B.vy -= dy * f;
        }
        const { w, h } = size.current;
        for (const { n, l } of arr) {
          const g = (n.id === cid ? 0.055 : n.hop === 1 ? 0.012 : 0.006) * a;
          l.vx += (w / 2 - l.x) * g;
          l.vy += (h / 2 - l.y) * g;
          if (!l.fixed) { l.x += l.vx * dt; l.y += l.vy * dt; }
          l.vx *= 0.86; l.vy *= 0.86;
          l.x = Math.max(34, Math.min(w - 34, l.x));
          l.y = Math.max(34, Math.min(h - 34, l.y));
        }
        alpha.current = a * 0.985;
      }

      /* ── 渲染 ── */
      const { w, h, dpr } = size.current;
      const { zoom, panX, panY } = view.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = t.bg;
      ctx.fillRect(0, 0, w, h);
      ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * panX, dpr * panY);

      /* 边 + 角色标签 */
      ctx.lineWidth = 1.2 / zoom;
      for (const e of es) {
        const A = L.get(e.from), B = L.get(e.to);
        if (!A || !B) continue;
        ctx.strokeStyle = t.ln;
        ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
        const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
        ctx.font = `${9 / zoom}px ui-monospace,Consolas,monospace`;
        ctx.fillStyle = t.dim;
        ctx.textAlign = 'center';
        ctx.fillText(e.label, mx, my - 3);
      }

      /* 节点 */
      ctx.textAlign = 'center';
      for (const n of ns) {
        const l = L.get(n.id)!;
        const r = radius(n.kind, n.hop);
        const col = colorOf(n.kind, t);
        if (n.collapsed) {
          /* 折叠态：灰虚线环（参考图语言） */
          ctx.setLineDash([4 / zoom, 3 / zoom]);
          ctx.strokeStyle = t.dim2;
          ctx.lineWidth = 1.6 / zoom;
          ctx.beginPath(); ctx.arc(l.x, l.y, r, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = `${10 / zoom}px sans-serif`;
          ctx.fillStyle = t.dim2;
          ctx.fillText(n.hop2Count ? `＋${n.hop2Count}` : '＋', l.x, l.y + 3.5 / zoom);
        } else {
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(l.x, l.y, r, 0, Math.PI * 2); ctx.fill();
          if (n.loading) {
            ctx.strokeStyle = t.txt; ctx.lineWidth = 1.4 / zoom;
            ctx.beginPath(); ctx.arc(l.x, l.y, r + 3 / zoom, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.font = `${(n.hop === 0 ? 12 : 10) / zoom}px sans-serif`;
          ctx.fillStyle = '#fff';
          ctx.fillText(GLYPH[n.kind], l.x, l.y + (n.hop === 0 ? 4 : 3.4) / zoom);
        }
        /* 名称标签 */
        ctx.font = `${(n.hop === 0 ? 12 : 10.5) / zoom}px sans-serif`;
        ctx.fillStyle = t.txt;
        ctx.fillText(n.label, l.x, l.y + r + 13 / zoom);
        if (n.sub && n.hop === 0) {
          ctx.font = `${9 / zoom}px ui-monospace,Consolas,monospace`;
          ctx.fillStyle = t.dim;
          ctx.fillText(n.sub, l.x, l.y + r + 26 / zoom);
        }
      }
    };

    const loop = (ts: number) => { if (!dead) { step(ts); raf = requestAnimationFrame(loop); } };
    raf = requestAnimationFrame(loop);
    iv = window.setInterval(() => step(performance.now()), 16); // IAB 冻结兜底

    /* ── 交互 ── */
    const toWorld = (sx: number, sy: number) => {
      const rect = cvs.getBoundingClientRect();
      const { zoom, panX, panY } = view.current;
      return { x: (sx - rect.left - panX) / zoom, y: (sy - rect.top - panY) / zoom };
    };
    const hit = (wx: number, wy: number) => {
      const { nodes: ns } = dataRef.current;
      const L = layout.current;
      let best: GNode | null = null; let bd = 1e9;
      for (const n of ns) {
        const l = L.get(n.id)!;
        const d = Math.hypot(l.x - wx, l.y - wy);
        const r = radius(n.kind, n.hop) + 8 / view.current.zoom;
        if (d < r && d < bd) { best = n; bd = d; }
      }
      return best;
    };
    const down = (e: PointerEvent) => {
      try { cvs.setPointerCapture(e.pointerId); } catch { /* 合成事件无活动指针 */ }
      const w = toWorld(e.clientX, e.clientY);
      const n = hit(w.x, w.y);
      drag.current = n
        ? { id: n.id, lx: w.x, ly: w.y, moved: 0 }
        : { pan: true, lx: e.clientX, ly: e.clientY, moved: 0 };
      if (n) { const l = layout.current.get(n.id); if (l) l.fixed = true; }
      alpha.current = Math.max(alpha.current, 0.35);
    };
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      if (d.pan) {
        view.current.panX += e.clientX - d.lx;
        view.current.panY += e.clientY - d.ly;
        d.lx = e.clientX; d.ly = e.clientY;
        return;
      }
      const w = toWorld(e.clientX, e.clientY);
      const l = layout.current.get(d.id!);
      if (l) { l.x = w.x; l.y = w.y; l.vx = 0; l.vy = 0; }
      d.moved += Math.hypot(w.x - d.lx, w.y - d.ly);
      d.lx = w.x; d.ly = w.y;
      alpha.current = Math.max(alpha.current, 0.5);
    };
    const up = (e: PointerEvent) => {
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      if (d.id) {
        const l = layout.current.get(d.id); if (l) l.fixed = false;
        if (d.moved < 5) {
          const n = dataRef.current.nodes.find((x) => x.id === d.id);
          if (n && n.hop === 1 && ['case', 'alarm', 'pass'].includes(n.kind)) onToggle(n.id);
        }
      }
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = cvs.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const v = view.current;
      const k = Math.exp(-e.deltaY * 0.0012);
      const z2 = Math.max(0.5, Math.min(2.2, v.zoom * k));
      const kk = z2 / v.zoom;
      v.panX = mx - (mx - v.panX) * kk;
      v.panY = my - (my - v.panY) * kk;
      v.zoom = z2;
    };
    cvs.addEventListener('pointerdown', down);
    cvs.addEventListener('pointermove', move);
    cvs.addEventListener('pointerup', up);
    cvs.addEventListener('pointercancel', up);
    cvs.addEventListener('wheel', wheel, { passive: false });

    return () => {
      dead = true;
      cancelAnimationFrame(raf); clearInterval(iv);
      ro.disconnect();
      cvs.removeEventListener('pointerdown', down);
      cvs.removeEventListener('pointermove', move);
      cvs.removeEventListener('pointerup', up);
      cvs.removeEventListener('pointercancel', up);
      cvs.removeEventListener('wheel', wheel);
    };
  }, [onToggle]);

  return (
    <div className="dfe-gcanvas-wrap" ref={wrapRef}>
      <canvas ref={cvsRef} />
      <div className="dfe-glegend">
        <div className="row"><i className="dot" style={{ background: 'var(--brand)' }} />人员</div>
        <div className="row"><i className="dot" style={{ background: CASE_COLOR }} />案件</div>
        <div className="row"><i className="dot" style={{ background: 'var(--ok)' }} />车辆/卡口</div>
        <div className="row"><i className="dot dash" />折叠 · 点开展开同案人</div>
        <div className="hint">力导向布局 · 可拖拽节点、滚轮缩放、空白平移；两跳封顶，每次展开均为真实查询</div>
      </div>
    </div>
  );
}
