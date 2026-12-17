import { useCallback, useEffect, useRef, useState } from 'react';
import type { FlowNodeStatus, ScriptMsg, TaskScript } from '../types';

export interface TaskStats {
  total: number;
  done: number;
  running: number;
  waiting: number;
}

/**
 * 多智能体群聊脚本播放引擎：
 * 按延时逐条渲染消息，同步进度 / 阶段 / 执行图节点状态 / 子任务统计，
 * 支持暂停、倍速、人工确认阻塞、动态追加消息。
 */
export function useTaskPlayback(
  script: TaskScript | null,
  playSignal: number,
  initialMode: 'start' | 'all',
  onFinished?: (s: TaskScript) => void,
) {
  const [visible, setVisible] = useState<ScriptMsg[]>([]);
  const [typingAgentId, setTypingAgentId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState('待启动');
  const [nodeStatus, setNodeStatus] = useState<Record<string, FlowNodeStatus>>({});
  const [stats, setStats] = useState<TaskStats>({ total: 0, done: 0, running: 0, waiting: 0 });
  const [decomposeStep, setDecomposeStep] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [waitingConfirm, setWaitingConfirm] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [speed, setSpeedState] = useState(1);

  const queue = useRef<ScriptMsg[]>([]);
  const idx = useRef(0);
  const timer = useRef<number | null>(null);
  const speedRef = useRef(1);
  const alive = useRef(true);
  const finishedRef = useRef(false);

  const clearTimer = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const applyEffects = useCallback((msg: ScriptMsg) => {
    if (msg.progress !== undefined) setProgress(msg.progress);
    if (msg.phase) setPhase(msg.phase);
    if (msg.nodeStatus) setNodeStatus((n) => ({ ...n, ...msg.nodeStatus }));
    if (msg.taskStats) setStats(msg.taskStats);
    if (msg.decomposeStep !== undefined) setDecomposeStep(msg.decomposeStep);
  }, []);

  const finish = useCallback(() => {
    clearTimer();
    setTypingAgentId(null);
    setPlaying(false);
    setFinished(true);
    finishedRef.current = true;
    if (script && finishedCbRef.current) finishedCbRef.current(script);
  }, [script]);

  const finishedCbRef = useRef(onFinished);
  finishedCbRef.current = onFinished;
  const finishRef = useRef(finish);
  finishRef.current = finish;

  const runNext = useCallback(() => {
    if (!alive.current) return;
    if (idx.current >= queue.current.length) {
      finishRef.current();
      return;
    }
    const msg = queue.current[idx.current];
    if (msg.from === 'agent' && msg.agentId) setTypingAgentId(msg.agentId);
    clearTimer();
    timer.current = window.setTimeout(() => {
      if (!alive.current) return;
      setTypingAgentId(null);
      setVisible((v) => [...v, msg]);
      applyEffects(msg);
      idx.current += 1;
      if (msg.waitForConfirm) {
        setWaitingConfirm(true);
        setPlaying(false);
        return;
      }
      if (idx.current >= queue.current.length) {
        finishRef.current();
        return;
      }
      runNext();
    }, Math.max(80, msg.delay / speedRef.current));
  }, [applyEffects]);

  const start = useCallback(() => {
    if (!script) return;
    alive.current = true;
    clearTimer();
    queue.current = script.msgs.map((m) => ({ ...m }));
    idx.current = 0;
    finishedRef.current = false;
    setVisible([]);
    setTypingAgentId(null);
    setProgress(0);
    setPhase('任务已创建');
    setNodeStatus({});
    setStats({ total: 0, done: 0, running: 0, waiting: 0 });
    setDecomposeStep(-1);
    setPaused(false);
    setFinished(false);
    setWaitingConfirm(false);
    setConfirmed(false);
    setPlaying(true);
    runNext();
  }, [script, runNext]);

  const showAll = useCallback(() => {
    if (!script) return;
    alive.current = true;
    clearTimer();
    queue.current = script.msgs.map((m) => ({ ...m }));
    idx.current = queue.current.length;
    setVisible(queue.current);
    setTypingAgentId(null);
    const last = [...script.msgs].reverse().find((m) => m.progress !== undefined);
    setProgress(last?.progress ?? 100);
    const lastPhase = [...script.msgs].reverse().find((m) => m.phase);
    setPhase(lastPhase?.phase ?? '已完成');
    const merged: Record<string, FlowNodeStatus> = {};
    script.msgs.forEach((m) => m.nodeStatus && Object.assign(merged, m.nodeStatus));
    setNodeStatus(merged);
    const lastStats = [...script.msgs].reverse().find((m) => m.taskStats);
    if (lastStats?.taskStats) setStats(lastStats.taskStats);
    setDecomposeStep(script.msgs.reduce((a, m) => Math.max(a, m.decomposeStep ?? -1), -1));
    setPaused(false);
    setFinished(true);
    finishedRef.current = true;
    setWaitingConfirm(false);
    setConfirmed(true);
    setPlaying(false);
  }, [script]);

  const pause = useCallback(() => {
    clearTimer();
    setPaused(true);
    setPlaying(false);
    setTypingAgentId(null);
  }, []);

  const resume = useCallback(() => {
    alive.current = true;
    setPaused(false);
    setPlaying(true);
    runNext();
  }, [runNext]);

  /** 动态追加消息（人工干预 / 添加 Agent） */
  const appendMessages = useCallback(
    (msgs: ScriptMsg[]) => {
      alive.current = true;
      queue.current.push(...msgs);
      if (finishedRef.current) {
        finishedRef.current = false;
        setFinished(false);
        setPlaying(true);
        runNext();
      }
    },
    [runNext],
  );

  /** 人工确认 */
  const confirm = useCallback(
    (systemMsgs: ScriptMsg[]) => {
      alive.current = true;
      setWaitingConfirm(false);
      setConfirmed(true);
      setVisible((v) => [...v, ...systemMsgs]);
      queue.current.push(...systemMsgs);
      idx.current = queue.current.length; // 已即时展示
      setPlaying(true);
      runNext();
    },
    [runNext],
  );

  const setSpeed = useCallback(
    (n: number) => {
      speedRef.current = n;
      setSpeedState(n);
    },
    [],
  );

  /* 脚本切换：按 initialMode 呈现 */
  const scriptId = script?.taskId ?? null;
  const firstRun = useRef(true);
  useEffect(() => {
    if (!script) return;
    if (firstRun.current) {
      firstRun.current = false;
      if (playSignal > 0) start();
      else if (initialMode === 'all') showAll();
      else start();
      return;
    }
    if (initialMode === 'all') showAll();
    else start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scriptId]);

  /* 外部触发播放（playToken / 重新演示） */
  const lastSignal = useRef(playSignal);
  useEffect(() => {
    if (lastSignal.current === playSignal) return;
    lastSignal.current = playSignal;
    if (script) start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playSignal]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimer();
    };
  }, []);

  return {
    visible, typingAgentId, progress, phase, nodeStatus, stats, decomposeStep,
    playing, paused, finished, waitingConfirm, confirmed, speed,
    start, pause, resume, showAll, appendMessages, confirm, setSpeed,
  };
}
