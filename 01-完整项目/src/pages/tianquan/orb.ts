/* 点云光球引擎 —— 自静态母本 assistant.html 原样移植（demo-orb-chat 参数）
 * 透视按未形变 z（zu）计算，形变严格限于圆框内；noise 位移软限幅。
 * 框架无关：React 组件只负责 canvas 与双驱动循环。 */

export interface OrbSignal {
  listening: boolean;
  speaking: boolean;
  theater: boolean;
  /** 说话开始时间戳（performance.now），speak 期间驱动振幅包络 */
  speakT0: number;
}

export const SPEAK_MS = 4600;

const CT: Record<string, { op: GlobalCompositeOperation; p1: string; p2: string }> = {
  t1: { op: 'lighter', p1: '126,168,255', p2: '77,107,254' },
  t3: { op: 'source-over', p1: '29,95,214', p2: '96,150,235' },
};

export function fib(n: number, r: number): number[][] {
  const a: number[][] = [];
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const rad = Math.sqrt(Math.max(0, 1 - y * y));
    const th = ga * i;
    a.push([Math.cos(th) * rad * r, y * r, Math.sin(th) * rad * r]);
  }
  return a;
}

export function sn(x: number, y: number, z: number, t: number): number {
  return (
    Math.sin(x * 1.7 + t) + Math.sin(y * 2.3 + t * 1.1) + Math.sin(z * 1.9 + t * 0.9) +
    Math.sin((x + y + z) * 1.3 + t * 1.3)
  );
}

interface Pt { p: number[]; k: 0 | 1 }
export function mkPts(n1: number, n2: number): Pt[] {
  const outer = fib(n1, 1).map((p, i) => ({ p, k: (i % 3 === 0 ? 1 : 0) as 0 | 1 }));
  const inner = n2 ? fib(n2, 0.86).map((p) => ({ p, k: 1 as 0 | 1 })) : [];
  return outer.concat(inner);
}

/** 振幅包络：收音中等律动 · 说话收敛起伏（.42 系数） · 空闲微呼吸 */
export function vol(now: number, sig: OrbSignal): number {
  if (sig.listening) return 0.1 + 0.09 * Math.abs(Math.sin((now / 1000) * 2.4));
  if (!sig.speaking) return sig.theater ? 0.06 : 0.02;
  const dt = (now - sig.speakT0) / 1000;
  const d = SPEAK_MS / 1000;
  if (dt > d) return 0.06;
  const env = dt < 0.5 ? dt / 0.5 : dt > d - 0.7 ? Math.max(0, (d - dt) / 0.7) : 1;
  const ph = Math.max(0, Math.sin(dt * 2.2)) * (0.55 + 0.45 * Math.sin(dt * 9.1 + 1.3));
  return 0.08 + 0.42 * env * Math.max(0.12, ph);
}

export function drawOrb(
  c2: CanvasRenderingContext2D, pts: Pt[], S: number, now: number,
  amp: number, spd: number, cx: number, cy: number, sc: number, dotR: number, boost: number, theme: string,
): void {
  const c = CT[theme] || CT.t1;
  const t = now / 1000;
  const ph = t * (0.55 + 0.5 * Math.min(2.4, spd));
  const rot = t * 0.24 + 0.18 * Math.sin(t * 0.4);
  c2.clearRect(0, 0, S, S);
  c2.globalCompositeOperation = c.op;
  const cR = Math.cos(rot), sR = Math.sin(rot), cX = Math.cos(-0.35), sX = Math.sin(-0.35);
  for (let i = 0; i < pts.length; i++) {
    const q = pts[i];
    const p = q.p;
    const n = sn(p[0] * 2.1, p[1] * 2.1, p[2] * 2.1, ph + q.k * 7);
    const nc = n / (1 + 0.22 * Math.abs(n)); // 位移软限幅
    const rr = 1 + amp * 0.55 * nc;
    const x = p[0] * rr, y = p[1] * rr, z = p[2] * rr;
    const x1 = x * cR - z * sR, z1 = x * sR + z * cR;
    const y2 = y * cX - z1 * sX, z2 = y * sX + z1 * cX;
    const zu = p[1] * sX + (p[0] * sR + p[2] * cR) * cX; // 未形变 z → 透视
    const s = 1.6 / (1.6 - zu * 0.4);
    const px = cx + x1 * s * sc, py = cy + y2 * s * sc;
    if (px < S * 0.015 || px > S * 0.985 || py < S * 0.015 || py > S * 0.985) continue;
    const depth = (s - 0.79) / 0.45;
    const al = Math.min(1, (0.16 + 0.66 * depth) * boost);
    c2.fillStyle = `rgba(${q.k ? c.p2 : c.p1},${al.toFixed(3)})`;
    c2.beginPath();
    c2.arc(px, py, dotR * (0.8 + 1.6 * depth), 0, 6.2832);
    c2.fill();
  }
  c2.globalCompositeOperation = 'source-over';
}

/** 每帧计算一次的全局微呼吸 */
export function frameAmp(now: number, v: number): number {
  const amb = (Math.sin(now / 1000 * 0.5) + 1) / 2;
  return 0.07 + amb * 0.05 + v * 0.35;
}
export function frameSpd(v: number): number {
  return 0.7 + v * 1.2;
}
