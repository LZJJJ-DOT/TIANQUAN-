import { useCallback, useEffect, useRef } from 'react';

export interface TimelineEvent { t: number; done: boolean; fn: () => void }

/**
 * 绝对时间调度器（静态母本 sched/at/pump 移植）。
 * IAB/后台标签的 setTimeout 链会乱序，主时间线必须走绝对时间：
 * 事件全部带绝对时间戳预排进数组，100ms pump 轮询按 now 触发，done 幂等，
 * 单事件 try-catch 隔离（一个坏事件不能卡死整条时间线）。
 */
export function useAbsTimeline() {
  const evts = useRef<TimelineEvent[]>([]);
  const t0 = useRef(0);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    const iv = window.setInterval(() => {
      const now = performance.now() - t0.current;
      for (let i = 0; i < evts.current.length; i++) {
        const s = evts.current[i];
        if (s.done || now < s.t) continue;
        s.done = true;
        try { s.fn(); } catch (e) { /* 隔离：记录但不中断 */ console.warn('[tqa sched]', s.t, e); }
      }
      // 已完成事件定期回收，防止长会话膨胀
      if (evts.current.length > 4000) evts.current = evts.current.filter((s) => !s.done);
    }, 100);
    return () => { alive.current = false; window.clearInterval(iv); };
  }, []);

  /** 时间原点归零（重放时调用） */
  const reset = useCallback(() => { t0.current = performance.now(); }, []);
  /** 当前时间线上已流逝的 ms */
  const now = useCallback(() => performance.now() - t0.current, []);
  /** 在绝对时间 t（ms）触发 fn */
  const at = useCallback((t: number, fn: () => void) => {
    if (!alive.current) return;
    evts.current.push({ t, done: false, fn });
  }, []);
  /** 清空未触发事件（保留 pump） */
  const clear = useCallback(() => { evts.current = []; }, []);
  /** 倍速切换：未触发事件按剩余时间缩放（r=新速/旧速，剩余墙钟时间 ÷ r） */
  const rescale = useCallback((r: number) => {
    const nowMs = performance.now() - t0.current;
    evts.current.forEach((s) => { if (!s.done && s.t > nowMs) s.t = nowMs + (s.t - nowMs) / r; });
  }, []);

  return { at, now, reset, clear, rescale };
}
