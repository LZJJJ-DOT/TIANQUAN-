/** 确定性伪随机（mulberry32），保证每次刷新 Mock 数据一致 */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = <T,>(rnd: () => number, arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
export const range = (rnd: () => number, min: number, max: number): number =>
  Math.floor(rnd() * (max - min + 1)) + min;
export const pad = (n: number, len = 2): string => String(n).padStart(len, '0');
