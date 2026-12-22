import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ApiConfig, CardSpec, ModelRole, RoleBinding, ScriptMsg } from '../types';
import { BrowserSpeechProvider, createSpeechProvider, QwenSpeechProvider, type SpeechProvider } from './SpeechProvider';
import { QwenOmniRealtimeAdapter, validateSpeechConfig, type DashScopeCfg } from '../llm/qwenRealtime';
import { plainText, TIANQUAN_SYSTEM_PROMPT, type LlmMessage } from '../llm/zhipuClient';
import {
  chatLogged, buildPlanMessages, parseAgentPlan, buildSynthesisMessages, splitDisplaySpeech, type AgentPlan,
} from '../llm/llmService';
import {
  getVoiceScript, matchFollowUp, resolveScript,
  type VMsg, type VoiceScript, type VoiceState,
} from './tianquanScripts';

/** 中文 Agent 名 → 平台 Agent ID（用于真实规划结果的可视化组队） */
const AGENT_ID_BY_NAME: Array<[RegExp, string]> = [
  [/案件材料/, 'case-material'], [/案件关联/, 'case-link'], [/视频/, 'video'], [/多模态/, 'multimodal'],
  [/法规/, 'law'], [/报告/, 'report'], [/融合|DFE/i, 'dfe'], [/研发|Zcode/i, 'zcode'],
  [/接处警|警情/, 'receive'], [/数据|研判/, 'data'],
];
const mapAgentName = (name: string): string => {
  for (const [re, id] of AGENT_ID_BY_NAME) if (re.test(name)) return id;
  return 'data';
};
const AGENT_DISPLAY: Record<string, string> = {
  data: '数据研判Agent', receive: '智能接处警Agent', 'case-material': '案件材料Agent', 'case-link': '案件关联Agent',
  video: '视频分析Agent', multimodal: '多模态Agent', law: '法规知识Agent', report: '报告生成Agent',
  dfe: '数据融合Agent', zcode: '公安研发ZcodeAgent',
};

/** 演示环境默认识别话术（模拟 ASR） */
export const DEFAULT_PHRASE = '天权，帮我分析一下今天上午的重点警情。';

export interface Acoustic {
  volume: number;
  speed: string;
  pitch: number;
  seconds: number;
  vad: boolean;
}

export interface MissionIntel {
  taskName: string;
  total: number;
  progress: number;
  phase: string;
  currentSkill: string | null;
  contextNote: string | null;
  active: boolean;
  agents: string[];
  skills: string[];
  dataSources: string[];
}

const IDLE_INTEL: MissionIntel = {
  taskName: '等待语音指令', total: 0, progress: 0, phase: '待机',
  currentSkill: null, contextNote: null, active: false, agents: [], skills: [], dataSources: [],
};

const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const fmtSec = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function useVoiceSession(options: {
  ttsEnabled: boolean;
  browserAsr: boolean;
  demoMode: boolean;
  apiConfig: ApiConfig | null;
  dashscopeConfig: DashScopeCfg | null;
  getModelForRole: (role: ModelRole) => { modelId: string; displayName: string; enabled: boolean };
  pushModelLog: (entry: { model: string; module: string; status: '成功' | '失败'; durationMs: number; tokens?: number; note?: string }) => void;
  /** 可选：模型自动降级后写回角色绑定（页面从 useApp 注入） */
  setRoleBinding?: (role: ModelRole, patch: { modelId?: string; displayName?: string }) => void;
}) {
  const { ttsEnabled, browserAsr, demoMode, apiConfig, dashscopeConfig, getModelForRole, pushModelLog, setRoleBinding } = options;

  const [state, setState] = useState<VoiceState>('READY');
  const [transcript, setTranscript] = useState('');
  const [transcriptFinal, setTranscriptFinal] = useState(false);
  const [messages, setMessages] = useState<ScriptMsg[]>([]);
  const [intel, setIntel] = useState<MissionIntel>(IDLE_INTEL);
  const [acoustic, setAcoustic] = useState<Acoustic>({ volume: 0, speed: '—', pitch: 0, seconds: 0, vad: false });
  const [lastBroadcast, setLastBroadcast] = useState('');
  const [ttsPaused, setTtsPaused] = useState(false);
  const [mockAsrNote, setMockAsrNote] = useState(false);

  const providerRef = useRef<SpeechProvider>(createSpeechProvider());
  const provider = providerRef.current;

  /* ---------------- 千问语音引擎（唯一语音 Provider） ---------------- */
  /** 模型自动降级后写回角色绑定（由页面注入） */
  const setRoleBindingRef = useRef<((role: ModelRole, patch: { modelId?: string; displayName?: string }) => void) | null>(null);
  setRoleBindingRef.current = setRoleBinding ?? null;
  const liveRef = useRef({ apiConfig, demoMode, ttsEnabled, browserAsr, dashscopeConfig, getModelForRole, pushModelLog });
  liveRef.current = { apiConfig, demoMode, ttsEnabled, browserAsr, dashscopeConfig, getModelForRole, pushModelLog };
  const qwenSpeechRef = useRef<QwenSpeechProvider | null>(null);
  if (!qwenSpeechRef.current) {
    qwenSpeechRef.current = new QwenSpeechProvider({
      getConfig: () => {
        const c = liveRef.current.dashscopeConfig;
        return c && c.enabled && c.apiKey.trim() ? c : null;
      },
      getAsrModel: () => liveRef.current.getModelForRole('speech_recognition_realtime'),
      getTtsModel: () => liveRef.current.getModelForRole('speech_synthesis_realtime'),
      log: (e) => liveRef.current.pushModelLog(e),
    });
  }
  /** 当前语音引擎选择：真实模式且角色启用 → 智谱；其次浏览器；否则模拟 */
  const speechModes = useCallback((): { asrMode: 'qwen' | 'browser' | 'mock'; ttsMode: 'qwen' | 'browser' | 'mock' } => {
    const { apiConfig, demoMode, ttsEnabled, browserAsr, getModelForRole } = liveRef.current;
    /* 千问语音（唯一语音 Provider）：百炼启用 + Key 已配 + 角色启用 */
    const dsOk = !!liveRef.current.dashscopeConfig?.enabled && !!liveRef.current.dashscopeConfig?.apiKey.trim();
    const qp = qwenSpeechRef.current!;
    const asrMode = dsOk && getModelForRole('speech_recognition_realtime').enabled && qp.asrAvailable
      ? ('qwen' as const)
      : browserAsr && provider.asrAvailable ? ('browser' as const) : ('mock' as const);
    const ttsMode = dsOk && getModelForRole('speech_synthesis_realtime').enabled && ttsEnabled
      ? ('qwen' as const)
      : ttsEnabled && provider.ttsAvailable ? ('browser' as const) : ('mock' as const);
    return { asrMode, ttsMode };
  }, [provider]);
  /** 停止/暂停/恢复全部播报（浏览器 + 智谱 TTS 双引擎兜底） */
  const stopAllSpeaking = useCallback(() => {
    provider.stopSpeaking();
    qwenSpeechRef.current?.stopSpeaking();
  }, [provider]);
  const pauseAllSpeaking = useCallback(() => {
    provider.pauseSpeaking();
    qwenSpeechRef.current?.pauseSpeaking();
  }, [provider]);
  const resumeAllSpeaking = useCallback(() => {
    provider.resumeSpeaking();
    qwenSpeechRef.current?.resumeSpeaking();
  }, [provider]);

  const timers = useRef<number[]>([]);
  const alive = useRef(true);
  const aborted = useRef(false);
  const volumeRef = useRef(0);
  const speakTargetRef = useRef(0);
  const vadOn = useRef(false);
  const activeCount = useRef(0);
  const tickCount = useRef(0);
  const waveRef = useRef<number[]>(new Array(56).fill(0.04));
  const decomposeStep = useRef(-1);
  const lastScriptRef = useRef<VoiceScript | null>(null);
  const lastRealReplyRef = useRef<string>('');
  const seqRef = useRef(0);
  const listeningRef = useRef(false);
  const secondsRef = useRef(0);

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!alive.current) return;
      fn();
    }, ms);
    timers.current.push(id);
    return id;
  };

  /* ---------------- 声学参数模拟（仅客观数值，不做任何主观推断） ---------------- */
  useEffect(() => {
    const int = window.setInterval(() => {
      if (!alive.current) return;
      tickCount.current += 1;
      const t = tickCount.current;
      let target = 0;
      if (listeningRef.current) {
        if (t % 9 === 0) vadOn.current = Math.random() > 0.25; // 模拟语句/停顿交替
        target = vadOn.current ? 0.32 + Math.random() * 0.5 : 0.05 + Math.random() * 0.06;
        activeCount.current += vadOn.current ? 1 : 0;
      } else if (speakTargetRef.current > 0) {
        target = 0.26 + 0.34 * Math.abs(Math.sin(t * 0.35));
      }
      volumeRef.current = Math.max(0.02, volumeRef.current + (target - volumeRef.current) * 0.38);
      const v = volumeRef.current;
      // 波形缓冲（供 canvas 读取）
      waveRef.current.push(Math.max(0.03, v * (0.55 + 0.45 * Math.sin(t * 0.9)) * (0.75 + Math.random() * 0.5)));
      waveRef.current.shift();
      setAcoustic((a) => {
        const seconds = listeningRef.current ? a.seconds + 0.1 : a.seconds;
        secondsRef.current = seconds;
        return {
        volume: v,
        seconds,
        pitch: listeningRef.current ? 122 + 26 * Math.abs(Math.sin(t * 0.13)) + Math.random() * 8 : a.pitch,
        vad: listeningRef.current && v > 0.18,
        speed: listeningRef.current
          ? activeCount.current / Math.max(1, (seconds) * 10) > 0.62
            ? '偏快'
            : activeCount.current / Math.max(1, (seconds) * 10) > 0.34
              ? '正常'
              : '平稳'
          : a.speed,
        };
      });
    }, 100);
    return () => window.clearInterval(int);
  }, []);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimers();
      stopAllSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- 消息播放队列 ---------------- */
  const appendMsg = (m: ScriptMsg) => setMessages((ms) => [...ms, m]);

  const finishRun = useCallback((script: VoiceScript) => {
    lastScriptRef.current = script;
    setState('READY');
    setIntel((i) => ({ ...i, phase: '已完成', active: false, progress: i.total }));
    appendMsg({ id: `sys-${++seqRef.current}`, from: 'system', systemIcon: 'done', delay: 0, text: '任务完成 · 智能体工作组已解散，执行轨迹已沉淀' });
  }, []);

  const speakNow = useCallback(
    async (text: string, script: VoiceScript) => {
      setLastBroadcast(text);
      setState('SPEAKING');
      speakTargetRef.current = 1;
      setTtsPaused(false);
      const est = Math.min(9000, Math.max(1200, text.length * 240));
      const realTts = speechModes().ttsMode === 'qwen';
      if (ttsEnabled) {
        /* 兜底：个别环境不触发 onended，超时后仍正常收尾（真实 TTS 含合成耗时，上限放宽） */
        const capMs = realTts ? Math.min(30000, est * 2 + 6000) : Math.min(15000, est * 1.8 + 2800);
        const cap = sleep(capMs);
        if (realTts) {
          await Promise.race([
            qwenSpeechRef.current!.speak(text).catch((e) => {
              /* 合成失败不中断流程：文字结果已在对话中展示 */
              appendMsg({
                id: `sys-${++seqRef.current}`, from: 'system', systemIcon: 'warn', delay: 0,
                text: `语音合成失败：${e instanceof Error ? e.message : String(e)}（文字结果已在对话中展示）`,
              });
            }),
            cap,
          ]);
        } else {
          await Promise.race([provider.speak(text), cap]);
        }
      } else {
        await sleep(est);
      }
      speakTargetRef.current = 0;
      volumeRef.current = 0.02;
      if (!alive.current || aborted.current) return;
      finishRun(script);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ttsEnabled, provider, finishRun, speechModes],
  );

  const runQueue = useCallback(
    (script: VoiceScript, userText?: string) => {
      clearTimers();
      aborted.current = false;
      const msgs: VMsg[] = script.msgs.map((m, i) =>
        i === 0 && userText ? { ...m, text: userText } : m,
      );
      setIntel({
        taskName: script.taskName,
        total: script.subtasks,
        progress: 0,
        phase: '任务理解',
        currentSkill: null,
        contextNote: null,
        active: true,
        agents: script.agents,
        skills: script.skills,
        dataSources: script.dataSources,
      });
      setMessages((ms) =>
        ms.length > 0
          ? [...ms, { id: `sep-${++seqRef.current}`, from: 'system', systemIcon: 'info', delay: 0, text: '—— 新语音任务 ——' }]
          : ms,
      );
      let idx = 0;
      const step = () => {
        if (idx >= msgs.length) return;
        const m = msgs[idx];
        idx += 1;
        later(() => {
          appendMsg(m);
          if (m.state) setState(m.state);
          if (m.progress !== undefined) setIntel((i) => ({ ...i, progress: m.progress! }));
          if (m.skill) setIntel((i) => ({ ...i, currentSkill: m.skill! }));
          if (m.decomposeStep !== undefined) decomposeStep.current = m.decomposeStep;
          setIntel((i) => ({
            ...i,
            phase:
              m.state === 'EXECUTING' ? '多智能体协同分析'
              : m.state === 'SPEAKING' ? '结果播报'
              : m.state === 'THINKING' ? '任务拆解'
              : i.phase,
          }));
          if (m.speak) {
            later(() => speakNow(m.speak!, script), 350);
            return;
          }
          step();
        }, m.delay);
      };
      step();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [speakNow],
  );

  /* ---------------- 语音输入 ---------------- */
  const bindBrowserAsr = useCallback(() => {
    if (provider instanceof BrowserSpeechProvider) {
      provider.setCallbacks(
        (interim) => {
          setTranscript(interim);
          setTranscriptFinal(false);
        },
        () => {
          /* 由 stopListening 统一收尾 */
        },
      );
    }
  }, [provider]);

  const startListening = useCallback(() => {
    clearTimers();
    aborted.current = true; // 打断可能未结束的播报链
    stopAllSpeaking();
    speakTargetRef.current = 0;
    setTtsPaused(false);
    setTranscript('');
    setTranscriptFinal(false);
    setAcoustic((a) => ({ ...a, seconds: 0 }));
    activeCount.current = 0;
    listeningRef.current = true;
    vadOn.current = true;
    setState('LISTENING');
    const asrMode = speechModes().asrMode;
    setMockAsrNote(asrMode === 'mock');
    if (asrMode === 'qwen') {
      qwenSpeechRef.current!.startListening();
    } else if (asrMode === 'browser') {
      bindBrowserAsr();
      provider.startListening();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [browserAsr, provider, bindBrowserAsr, speechModes]);

  /** 渐进显示识别文本（模拟 ASR） */
  const typeTranscript = useCallback((text: string, done: () => void) => {
    let i = 0;
    const tick = () => {
      i += 1;
      setTranscript(text.slice(0, i));
      if (i < text.length) later(tick, 46);
      else later(done, 420);
    };
    later(tick, 120);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- 真实模式 v2：AgentPlan → 组队 → 子任务 → 人工确认 → 汇总分离播报 ---------------- */
  const [pendingConfirm, setPendingConfirm] = useState<{ reason: string } | null>(null);
  const confirmResolver = useRef<((action: 'continue' | 'modify' | 'terminate') => void) | null>(null);

  const runRealFlow = useCallback(
    async (text: string) => {
      const cfg = apiConfig;
      if (!cfg?.apiKey.trim()) return;
      aborted.current = false;
      const orch = getModelForRole('orchestrator');
      const logMeta = { module: '天权助手', log: pushModelLog };
      const guard = () => alive.current && !aborted.current;

      setIntel({
        taskName: '任务规划中', total: 3, progress: 0, phase: '任务理解', active: true,
        agents: [], skills: [orch.displayName], dataSources: cfg.webSearch ? ['Web 搜索工具'] : [],
        currentSkill: orch.displayName, contextNote: null,
      });
      setMessages((ms) =>
        ms.length > 0
          ? [...ms, { id: `sep-${++seqRef.current}`, from: 'system', systemIcon: 'info', delay: 0, text: '—— 新语音任务（真实调用） ——' } as ScriptMsg]
          : ms,
      );
      appendMsg({ id: `u-${++seqRef.current}`, from: 'user', delay: 0, text });
      setState('UNDERSTANDING');
      await sleep(650);
      if (!guard()) return;
      appendMsg({ id: `m-${++seqRef.current}`, from: 'agent', agentId: 'master', delay: 0, text: '收到，我正在理解您的任务。' });
      setState('THINKING');
      setIntel((i) => ({ ...i, phase: '模型推理 · 生成执行计划', progress: 1 }));
      await sleep(500);
      if (!guard()) return;
      appendMsg({
        id: `m-${++seqRef.current}`, from: 'agent', agentId: 'master', delay: 0,
        text: `天权主控模型（${orch.displayName}）正在理解任务并生成 AgentPlan${cfg.webSearch ? '（联网搜索已启用）' : ''}…`,
      });

      /* 阶段一：Orchestrator 生成 AgentPlan */
      const history: LlmMessage[] = [
        { role: 'system', content: TIANQUAN_SYSTEM_PROMPT },
        ...(lastRealReplyRef.current ? [{ role: 'assistant' as const, content: lastRealReplyRef.current }] : []),
      ];
      let plan: AgentPlan | null = null;
      try {
        const planResp = await chatLogged(cfg, {
          messages: buildPlanMessages(text, history), useWebSearch: false, maxTokens: 1000, temperature: 0.3,
        }, logMeta);
        if (!guard()) return;
        plan = parseAgentPlan(planResp.content, text);
      } catch (e) {
        if (!guard()) return;
        appendMsg({
          id: `sys-${++seqRef.current}`, from: 'system', systemIcon: 'warn', delay: 0,
          text: `真实调用失败：${e instanceof Error ? e.message : String(e)}（可在「API 配置」中检查，或打开演示开关回退）`,
        });
        setState('READY');
        setIntel((i) => ({ ...i, active: false, phase: '调用失败' }));
        return;
      }

      const agentIds = plan ? Array.from(new Set(plan.needAgents.map(mapAgentName))) : ['data'];

      if (plan) {
        /* 展示任务拆解与组队 */
        appendMsg({
          id: `m-${++seqRef.current}`, from: 'agent', agentId: 'master', delay: 300,
          text: '任务理解完成，正在进行任务拆解。',
          cards: [{ kind: 'decompose', title: `AgentPlan · ${plan.taskName}`, steps: plan.subtasks.map((t) => `${t.id} ${t.title}（${t.assignedAgent}）`) } as CardSpec],
        });
        await sleep(1500);
        if (!guard()) return;
        appendMsg({
          id: `m-${++seqRef.current}`, from: 'agent', agentId: 'master', delay: 400,
          text: `本次任务需要 ${plan.needAgents.join('、')} 能力，AutoClaw 正在组建智能体工作组。`,
        });
        setIntel((i) => ({
          ...i, taskName: plan!.taskName, total: plan!.subtasks.length, progress: 0,
          phase: '组建工作组', agents: agentIds,
          skills: plan!.subtasks.map((t) => `${t.title.slice(0, 8)}…`), dataSources: cfg.webSearch ? ['Web 搜索工具'] : [],
        }));
        for (const id of agentIds) {
          await sleep(520);
          if (!guard()) return;
          appendMsg({ id: `sys-${++seqRef.current}`, from: 'system', systemIcon: 'join', delay: 0, text: `${AGENT_DISPLAY[id] ?? id} 已加入任务` });
        }
        setState('EXECUTING');
        setIntel((i) => ({ ...i, phase: '多智能体协同分析' }));

        /* 子任务执行可视化（计划由真实模型生成，执行过程为演示模拟，数据层保持 Mock） */
        for (let k = 0; k < plan.subtasks.length; k++) {
          const st = plan.subtasks[k];
          const aid = mapAgentName(st.assignedAgent);
          await sleep(900);
          if (!guard()) return;
          appendMsg({
            id: `a-${++seqRef.current}`, from: 'agent', agentId: aid, delay: 0,
            text: `已收到子任务 ${st.id}：${st.title}。`,
            cards: [{
              kind: 'skill', title: `${st.title} · ${AGENT_DISPLAY[aid] ?? aid}`, agentId: aid,
              inputs: [plan!.taskName], pipeline: ['子任务理解', 'Skill / 工具调用', '结果生成'],
              resultNote: `「${st.title}」执行完成（演示模拟执行，业务数据为 Mock）。`,
              stepMs: 480,
            } as CardSpec],
          });
          setIntel((i) => ({ ...i, progress: k + 1, currentSkill: `${st.title.slice(0, 8)}…` }));
          await sleep(2100);
          if (!guard()) return;
        }

        /* 人工确认节点 */
        if (plan.needHumanConfirmation) {
          setPendingConfirm({ reason: plan.confirmationReason || '本任务涉及结论性内容，需要人工确认后继续汇总。' });
          appendMsg({
            id: `m-${++seqRef.current}`, from: 'agent', agentId: 'master', delay: 300,
            text: '',
            cards: [{ kind: 'confirm', text: plan.confirmationReason || '本任务涉及结论性内容，需要人工确认后继续汇总。', note: 'AgentPlan.needHumanConfirmation = true' } as CardSpec],
          });
          const action = await new Promise<'continue' | 'modify' | 'terminate'>((resolve) => {
            confirmResolver.current = resolve;
          });
          confirmResolver.current = null;
          setPendingConfirm(null);
          if (!guard() || action !== 'continue') {
            appendMsg({ id: `sys-${++seqRef.current}`, from: 'system', systemIcon: 'warn', delay: 0, text: action === 'terminate' ? '任务已人工终止' : '任务已终止，请重新说出调整后的指令' });
            setState('READY');
            setIntel((i) => ({ ...i, active: false, phase: '已终止' }));
            return;
          }
          appendMsg({ id: `sys-${++seqRef.current}`, from: 'system', systemIcon: 'done', delay: 0, text: '人工确认通过，继续汇总' });
        }
      }

      /* 阶段二：综合汇总（Display / Speech 分离） */
      setIntel((i) => ({ ...i, phase: '结果汇总', currentSkill: orch.displayName }));
      appendMsg({ id: `m-${++seqRef.current}`, from: 'agent', agentId: 'master', delay: 300, text: '各子任务已完成，正在生成综合结果（屏幕完整版 + 语音精简版）…' });
      try {
        const finalResp = await chatLogged(cfg, {
          messages: buildSynthesisMessages(text, plan, history), useWebSearch: !!cfg.webSearch, maxTokens: 1500,
        }, logMeta);
        if (!guard()) return;
        const { display, speech } = splitDisplaySpeech(finalResp.content);
        lastRealReplyRef.current = display;
        setIntel((i) => ({ ...i, progress: i.total, phase: '结果播报' }));
        appendMsg({ id: `m-${++seqRef.current}`, from: 'agent', agentId: 'master', delay: 0, text: display });
        /* TTS：仅播报精简版（2-5 句，不朗读整表）；智谱 TTS 的调用日志由 Provider 内部记录 */
        await speakNow(speech, {
          id: 'real', phrase: text, taskName: plan?.taskName ?? '真实模型任务',
          subtasks: plan?.subtasks.length ?? 3, agents: agentIds,
          skills: [orch.displayName], dataSources: cfg.webSearch ? ['Web 搜索工具'] : [], msgs: [],
        });
      } catch (e) {
        if (!guard()) return;
        appendMsg({
          id: `sys-${++seqRef.current}`, from: 'system', systemIcon: 'warn', delay: 0,
          text: `汇总调用失败：${e instanceof Error ? e.message : String(e)}`,
        });
        setState('READY');
        setIntel((i) => ({ ...i, active: false, phase: '调用失败' }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [apiConfig, speakNow, getModelForRole, pushModelLog, ttsEnabled, provider],
  );

  /** 实时模式文字输入：与 Omni 语音同链路交互 */
  const realtimeSendText = useCallback((text: string) => {
    const t = text.trim();
    if (!t || !realtimeRef.current) return;
    appendMsg({ id: `u-${++seqRef.current}`, from: 'user', delay: 0, text: t });
    realtimeReplyRef.current = null;
    realtimeRef.current.sendText(t);
  }, []);

  /** 人工确认操作（AgentPlan.needHumanConfirmation） */
  const confirmPlan = useCallback(() => {
    confirmResolver.current?.('continue');
  }, []);
  const modifyPlan = useCallback(() => {
    confirmResolver.current?.('modify');
  }, []);
  const terminatePlan = useCallback(() => {
    confirmResolver.current?.('terminate');
  }, []);

  /* ---------------- Qwen Omni Realtime 实时语音对话（听+说一条 WebSocket 链路） ---------------- */
  const realtimeRef = useRef<QwenOmniRealtimeAdapter | null>(null);
  const [realtimeActive, setRealtimeActive] = useState(false);
  const realtimeReplyRef = useRef<{ id: string; text: string } | null>(null);

  const realtimeRole = getModelForRole('realtime_voice');
  const realtimeReady = !demoMode && realtimeRole.enabled && validateSpeechConfig(dashscopeConfig, { workspace: true, model: realtimeRole.modelId }) === null;

  const stopRealtime = useCallback(() => {
    realtimeRef.current?.close();
    realtimeRef.current = null;
    setRealtimeActive(false);
    setState('READY');
    setIntel(IDLE_INTEL);
  }, []);

  const startRealtime = useCallback(() => {
    const invalid = validateSpeechConfig(dashscopeConfig, { workspace: true, model: getModelForRole('realtime_voice').modelId });
    if (invalid) {
      appendMsg({ id: `sys-${++seqRef.current}`, from: 'system', systemIcon: 'warn', delay: 0, text: `无法进入实时对话：${invalid}` });
      return;
    }
    clearTimers();
    aborted.current = true;
    stopAllSpeaking();
    const model = getModelForRole('realtime_voice');
    const t0 = performance.now();
    setRealtimeActive(true);
    setState('UNDERSTANDING');
    setIntel({
      taskName: 'Qwen Omni 实时对话', total: 1, progress: 0, phase: '建立实时连接', active: true,
      agents: [], skills: [model.displayName], dataSources: [], currentSkill: model.displayName, contextNote: null,
    });
    appendMsg({
      id: `sys-${++seqRef.current}`, from: 'system', systemIcon: 'info', delay: 0,
      text: `已进入实时对话模式（${model.displayName}）——直接说话即可，说完自动应答；点击语音球结束会话`,
    });
    realtimeRef.current = new QwenOmniRealtimeAdapter(dashscopeConfig!, model.modelId, {
      onModelSwitched: (mid) => {
        appendMsg({ id: `sys-${++seqRef.current}`, from: 'system', systemIcon: 'info', delay: 0, text: `首选模型未开通（4401），已自动切换到 ${mid} 继续会话` });
        setRoleBindingRef.current?.('realtime_voice', { modelId: mid, displayName: mid });
      },
      onStatus: (s) => {
        if (!alive.current) return;
        if (s === 'listening') {
          setState('LISTENING');
          listeningRef.current = true;
          setIntel((i) => ({ ...i, phase: '聆听中 · 直接说话', active: true }));
        } else if (s === 'thinking') {
          setState('THINKING');
          setIntel((i) => ({ ...i, phase: '模型理解与推理' }));
        } else if (s === 'speaking') {
          setState('SPEAKING');
          speakTargetRef.current = 1;
          setIntel((i) => ({ ...i, phase: '实时语音应答' }));
        } else if (s === 'closed' || s === 'error') {
          listeningRef.current = false;
          speakTargetRef.current = 0;
          if (realtimeRef.current) {
            realtimeRef.current = null;
            setRealtimeActive(false);
            setState('READY');
            setIntel(IDLE_INTEL);
          }
        }
      },
      onUserTranscript: (text) => {
        if (!alive.current) return;
        appendMsg({ id: `u-${++seqRef.current}`, from: 'user', delay: 0, text });
        setTranscript(text);
        setTranscriptFinal(true);
      },
      onAssistantDelta: (delta) => {
        if (!alive.current) return;
        /* 渐进更新同一条助手消息 */
        const cur = realtimeReplyRef.current;
        if (cur) {
          cur.text += delta;
          setMessages((ms) => ms.map((m) => (m.id === cur.id ? { ...m, text: cur.text } : m)));
        } else {
          const id = `m-${++seqRef.current}`;
          realtimeReplyRef.current = { id, text: delta };
          setMessages((ms) => [...ms, { id, from: 'agent', agentId: 'master', delay: 0, text: delta } as ScriptMsg]);
        }
      },
      onAssistantDone: () => {
        realtimeReplyRef.current = null;
        setLastBroadcast('实时语音已播报');
      },
      onDuration: (ms) => {
        pushModelLog({ model: model.displayName, module: '天权助手 · 实时对话（Qwen Omni）', status: '成功', durationMs: ms, note: '实时语音一轮对话' });
      },
      onError: (msg) => {
        if (!alive.current) return;
        appendMsg({ id: `sys-${++seqRef.current}`, from: 'system', systemIcon: 'warn', delay: 0, text: `实时对话错误：${msg}` });
        pushModelLog({ model: model.displayName, module: '天权助手 · 实时对话', status: '失败', durationMs: Math.round(performance.now() - t0), note: msg.slice(0, 40) });
        realtimeRef.current?.close();
        realtimeRef.current = null;
        setRealtimeActive(false);
        setState('READY');
        setIntel(IDLE_INTEL);
      },
    });
  }, [apiConfig, dashscopeConfig, getModelForRole, pushModelLog, stopAllSpeaking]);

  useEffect(() => () => {
    realtimeRef.current?.close();
    realtimeRef.current = null;
  }, []);

  const dispatchText = useCallback(
    (text: string) => {
      /* 演示开关关闭且已配置 Key：真实调用智谱大模型 */
      if (!demoMode && apiConfig?.apiKey.trim()) {
        void runRealFlow(text);
        return;
      }
      const follow = matchFollowUp(text, lastScriptRef.current);
      if (follow) {
        setIntel((i) => ({ ...i, contextNote: follow.contextNote }));
        runQueue(follow.script, text);
        return;
      }
      runQueue(resolveScript(text), text);
    },
    [runQueue, demoMode, apiConfig, runRealFlow],
  );

  const stopListening = useCallback(() => {
    if (!listeningRef.current) return;
    listeningRef.current = false;
    const asrMode = speechModes().asrMode;
    provider.stopListening();
    setState('UNDERSTANDING');

    /* 千问 ASR-Realtime：停止录音 → PCM16 → WebSocket 转写 */
    if (asrMode === 'qwen') {
      void (async () => {
        try {
          const text = await qwenSpeechRef.current!.stopAndTranscribe!();
          if (!alive.current) return;
          setTranscript(text);
          setTranscriptFinal(true);
          later(() => dispatchText(text), 600);
        } catch (e) {
          if (!alive.current) return;
          appendMsg({
            id: `sys-${++seqRef.current}`, from: 'system', systemIcon: 'warn', delay: 0,
            text: `语音识别失败：${e instanceof Error ? e.message : String(e)}`,
          });
          setState('READY');
          setIntel((i) => ({ ...i, active: false, phase: '识别失败' }));
        }
      })();
      return;
    }

    /* 浏览器 ASR：调用日志记录音频时长（模拟识别不记录） */
    if (asrMode === 'browser') {
      const asr = getModelForRole('speech_recognition_realtime');
      pushModelLog({
        model: asr.displayName, module: '天权助手', status: '成功', durationMs: 800,
        note: `${secondsRef.current.toFixed(1)}s Audio`,
      });
      const final = transcript.trim();
      later(() => {
        setTranscriptFinal(true);
        const text = final || DEFAULT_PHRASE;
        setTranscript(text);
        later(() => dispatchText(text), 700);
      }, 500);
      return;
    }
    /* 模拟 ASR：在「正在理解」阶段渐进显示识别文本 */
    later(() => typeTranscript(DEFAULT_PHRASE, () => {
      setTranscriptFinal(true);
      later(() => dispatchText(DEFAULT_PHRASE), 600);
    }), 500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, transcript, dispatchText, typeTranscript, speechModes, getModelForRole, pushModelLog]);

  /** 快捷指令：模拟用户已说出对应内容，走完整语音流程 */
  const runCommand = useCallback(
    (id: string) => {
      const script = getVoiceScript(id);
      if (!script) return;
      clearTimers();
      aborted.current = true;
      stopAllSpeaking();
      speakTargetRef.current = 0;
      setTranscript('');
      setTranscriptFinal(false);
      setAcoustic((a) => ({ ...a, seconds: 0 }));
      activeCount.current = 0;
      const realChain = !demoMode && !!apiConfig?.apiKey.trim();
      if (realChain) {
        /* 真实模式：直达真实链路（千问 ASR 语义 → 智谱主控 → 千问 TTS），不再模拟聆听/打字 */
        setMockAsrNote(false);
        setState('LISTENING');
        later(() => {
          setTranscript(script.phrase);
          setTranscriptFinal(true);
          listeningRef.current = false;
          setState('UNDERSTANDING');
          later(() => dispatchText(script.phrase), 500);
        }, 900);
        return;
      }
      /* 演示模式：保留聆听 1.6s → 渐进识别 → 剧本执行 */
      listeningRef.current = true;
      vadOn.current = true;
      setState('LISTENING');
      setMockAsrNote(true);
      later(() => typeTranscript(script.phrase, () => {
        setTranscriptFinal(true);
        later(() => {
          listeningRef.current = false;
          setState('UNDERSTANDING');
          later(() => dispatchText(script.phrase), 650);
        }, 500);
      }), 1600);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [provider, typeTranscript, dispatchText, demoMode, apiConfig],
  );

  /** 播报中点击语音球：打断 → 继续聆听（保留上下文） */
  const interrupt = useCallback(() => {
    if (state !== 'SPEAKING') return;
    aborted.current = true;
    stopAllSpeaking();
    speakTargetRef.current = 0;
    appendMsg({ id: `sys-${++seqRef.current}`, from: 'system', systemIcon: 'warn', delay: 0, text: '播报已打断 · 继续聆听（任务上下文已保留）' });
    startListening();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, provider, startListening]);

  /* ---------------- TTS 控制 ---------------- */
  const ttsStop = useCallback(() => {
    aborted.current = true;
    stopAllSpeaking();
    speakTargetRef.current = 0;
    setState('READY');
    setTtsPaused(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopAllSpeaking]);

  const ttsToggle = useCallback(() => {
    if (ttsPaused) {
      resumeAllSpeaking();
      setTtsPaused(false);
    } else {
      pauseAllSpeaking();
      setTtsPaused(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ttsPaused, pauseAllSpeaking, resumeAllSpeaking]);

  const ttsReplay = useCallback(() => {
    if (!lastBroadcast || !lastScriptRef.current) return;
    aborted.current = true;
    stopAllSpeaking();
    later(() => speakNow(lastBroadcast, lastScriptRef.current!), 120);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastBroadcast, speakNow, stopAllSpeaking]);

  const orbClick = useCallback(() => {
    if (realtimeActive) {
      stopRealtime();
      return;
    }
    if (state === 'SPEAKING') interrupt();
    else if (state === 'LISTENING') stopListening();
    else if (state === 'READY') startListening();
    // UNDERSTANDING / THINKING / EXECUTING：工作中点击无效
  }, [state, realtimeActive, interrupt, stopListening, startListening, stopRealtime]);

  const modes = speechModes();
  return {
    providerName: modes.asrMode === 'qwen' || modes.ttsMode === 'qwen'
      ? '千问语音引擎（Qwen3-ASR / Qwen3-TTS Realtime · 百炼）'
      : provider.name,
    asrMode: modes.asrMode,
    ttsMode: modes.ttsMode,
    asrReal: provider.asrAvailable || modes.asrMode === 'qwen',
    ttsReal: provider.ttsAvailable || modes.ttsMode === 'qwen',
    realtimeReady,
    realtimeActive,
    startRealtime,
    stopRealtime,
    realtimeSendText,
    state,
    transcript,
    transcriptFinal,
    mockAsrNote,
    messages,
    intel,
    decomposeStep: decomposeStep.current,
    acoustic: { ...acoustic, secondsText: fmtSec(acoustic.seconds) },
    waveRef,
    lastBroadcast,
    ttsPaused,
    pendingConfirm,
    confirmPlan,
    modifyPlan,
    terminatePlan,
    busy: state === 'UNDERSTANDING' || state === 'THINKING' || state === 'EXECUTING',
    startListening,
    stopListening,
    runCommand,
    interrupt,
    orbClick,
    ttsPlay: ttsReplay,
    ttsPause: ttsToggle,
    ttsStop,
  };
}
