import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, X, Square, Maximize2, Loader2, CheckCircle2, ShieldAlert, MapPin, ChevronRight, AudioWaveform } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { executeSystemAction, makeAction, moduleByName, MODULE_LABEL, TOOL_LEVELS, type BusContext, type SystemAction } from './systemTools';
import { QwenOmniRealtimeAdapter, validateSpeechConfig, type OmniToolDef, type DashScopeCfg } from '../llm/qwenRealtime';

/**
 * Tianquan Global Agent · 全局悬浮球（挂在 App 根层级，页面切换不销毁会话）
 * - Option/Alt + Space 唤醒（不占用普通 Space）
 * - 演示命令解析 → SystemAction → SystemActionBus 执行 → 语音反馈（浏览器 TTS / 模拟）
 * - L3 高影响操作弹出人工确认卡片（WAITING_CONFIRMATION）
 */

type OrbState = 'READY' | 'LISTENING' | 'UNDERSTANDING' | 'THINKING' | 'EXECUTING' | 'SPEAKING' | 'WAITING_CONFIRMATION' | 'ERROR';

const QUICK_DEMOS: Array<{ label: string; utterance: string }> = [
  { label: '打开天权助手', utterance: '天权，打开天权助手。' },
  { label: '找案件材料Agent', utterance: '打开智能体广场，找到案件材料分析助手。' },
  { label: '警情库+解释', utterance: '打开数据融合中心，看看警情库，解释一下这个表。' },
  { label: '分析重复警情', utterance: '打开天权助手，帮我研究近一个月海淀区重复警情的情况。' },
  { label: '做到哪了', utterance: '做到哪了？' },
  { label: '停一下', utterance: '停一下。' },
];

/** 演示 NLU：一句话 → 结构化 SystemAction 序列（System + Business Tools） */
function parseUtterance(text: string): { speak: string; actions: SystemAction[] } {
  const actions: SystemAction[] = [];
  /* 动作一：系统导航 */
  const module = moduleByName(text);
  if (module && !/天权助手/.test(text)) actions.push(makeAction('navigate_to', { module }));
  /* 动作二：对象定位 / 业务任务 */
  if (/案件材料/.test(text)) actions.push(makeAction('open_agent', { agentId: 'case-material' }));
  else if (/警情库|警情数据/.test(text)) actions.push(makeAction('open_data_source', { dataSourceId: '警情库' }));
  if (/分析|研究|重复警情|综合|报告/.test(text)) {
    actions.push(makeAction('delegate_complex_task', { query: text.replace(/^天权[，,]?/, '').replace(/。$/, '') }));
  }
  if (actions.length === 0) {
    if (/做到哪|进度|怎么样了/.test(text)) actions.push(makeAction('query_task_status', {}));
    else if (/返回|上一页/.test(text)) actions.push(makeAction('back', {}));
    else if (/搜索|找一下|看看最近/.test(text)) actions.push(makeAction('search_system', { query: text.slice(-8) }));
    else if (/修改配置|删除|发布/.test(text)) actions.push(makeAction('modify_config', { target: 'demo' })); /* L3 演示 */
  }
  return { speak: '', actions };
}

export default function TianquanOrb() {
  const app = useApp();
  const { page, detailAgentId, activeTaskId, tasks, agents, toast, pushModelLog } = app;
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<OrbState>('READY');
  const [transcript, setTranscript] = useState('');
  const [log, setLog] = useState<Array<{ icon: 'user' | 'sys' | 'ok' | 'warn'; text: string }>>([]);
  const [pendingAction, setPendingAction] = useState<SystemAction | null>(null);
  const queueRef = useRef<SystemAction[]>([]);
  const timers = useRef<number[]>([]);
  const alive = useRef(true);
  const omniRef = useRef<QwenOmniRealtimeAdapter | null>(null);
  const [omniActive, setOmniActive] = useState(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      timers.current.forEach((t) => window.clearTimeout(t));
      window.speechSynthesis?.cancel();
      omniRef.current?.close();
      omniRef.current = null;
    };
  }, []);

  /* Option/Alt + Space 唤醒 */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && (e.altKey || e.metaKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (alive.current) fn();
    }, ms);
    timers.current.push(id);
  };

  const busCtx: BusContext = {
    page, setPage: app.setPage, agents, setDetailAgentId: app.setDetailAgentId,
    tasks, setActiveTaskId: app.setActiveTaskId, addTask: app.addTask,
    toast, log: pushModelLog,
  };
  const busCtxRef = useRef<BusContext>(busCtx);
  busCtxRef.current = busCtx;

  /* ---------------- Omni Realtime：配置齐全时全局球进入实时语音交互（听+说+Function Calling） ---------------- */
  const { dashscopeConfig, getModelForRole } = app;
  const omniModel = getModelForRole('realtime_voice');
  const omniReady = validateSpeechConfig(dashscopeConfig, { workspace: true, model: omniModel.modelId }) === null;

  const omniTools: OmniToolDef[] = [
    { type: 'function', name: 'navigate_to', description: '打开指定模块页面', parameters: { type: 'object', properties: { module: { type: 'string', description: 'dashboard/command/tianquan/agents/skills/datafusion/multimodal/zcode/knowledge/evaluation/models/admin' } }, required: ['module'] } },
    { type: 'function', name: 'open_agent', description: '打开指定智能体详情', parameters: { type: 'object', properties: { agentId: { type: 'string', description: '智能体ID或名称关键词' } }, required: ['agentId'] } },
    { type: 'function', name: 'open_task', description: '打开指定任务详情', parameters: { type: 'object', properties: { taskId: { type: 'string' } }, required: ['taskId'] } },
    { type: 'function', name: 'open_data_source', description: '打开数据源（如警情库）', parameters: { type: 'object', properties: { dataSourceId: { type: 'string' } }, required: ['dataSourceId'] } },
    { type: 'function', name: 'back', description: '返回上一页', parameters: { type: 'object', properties: {} } },
    { type: 'function', name: 'search_system', description: '搜索系统内的Agent/Skill/任务/数据源', parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
    { type: 'function', name: 'query_task_status', description: '查询当前任务进度状态', parameters: { type: 'object', properties: {} } },
    { type: 'function', name: 'delegate_complex_task', description: '把复杂业务任务委派给主控模型与AutoClaw多智能体执行（分析/研判/报告类任务）', parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
  ];

  const stopOmni = useCallback(() => {
    omniRef.current?.close();
    omniRef.current = null;
    setOmniActive(false);
    setState('READY');
  }, []);

  const startOmni = useCallback(() => {
    const invalid = validateSpeechConfig(dashscopeConfig, { workspace: true, model: omniModel.modelId });
    if (invalid) {
      setLog((l) => [...l.slice(-7), { icon: 'warn', text: invalid }]);
      return;
    }
    clearOmniTimers();
    const t0 = performance.now();
    setOmniActive(true);
    setState('UNDERSTANDING');
    setLog((l) => [...l.slice(-7), { icon: 'sys', text: `正在连接 ${omniModel.displayName} 实时语音（Qwen Omni）…` }]);
    omniRef.current = new QwenOmniRealtimeAdapter(
      dashscopeConfig as DashScopeCfg,
      omniModel.modelId,
      {
        onStatus: (st) => {
          if (!alive.current) return;
          if (st === 'listening') { setState('LISTENING'); setLog((l) => [...l.slice(-7), { icon: 'sys', text: '已连接 · 直接说话即可，说完自动应答' }]); }
          else if (st === 'thinking') setState('THINKING');
          else if (st === 'speaking') setState('SPEAKING');
          else if (st === 'closed' || st === 'error') {
            if (omniRef.current) { omniRef.current = null; setOmniActive(false); setState('READY'); }
          }
        },
        onModelSwitched: (mid) => {
          setLog((l) => [...l.slice(-7), { icon: 'sys', text: `首选模型未开通（4401），已自动切换到 ${mid}` }]);
          app.setRoleBinding('realtime_voice', { modelId: mid, displayName: mid });
        },
        onUserTranscript: (t) => setLog((l) => [...l.slice(-7), { icon: 'user', text: t }]),
        onAssistantDelta: () => undefined,
        onAssistantDone: (t) => {
          if (t) setLog((l) => [...l.slice(-7), { icon: 'sys', text: t }]);
          pushModelLog({ model: omniModel.displayName, module: '天权Global Agent · Omni', status: '成功', durationMs: Math.round(performance.now() - t0), note: '实时语音一轮对话' });
        },
        onFunctionCall: async (call) => {
          /* Function Calling → SystemActionBus 真实执行，结果回传 Omni 播报 */
          let params: Record<string, unknown> = {};
          try { params = JSON.parse(call.arguments || '{}') as Record<string, unknown>; } catch { /* 容错空参 */ }
          const action = makeAction(call.name, params);
          const r = executeSystemAction(action, busCtxRef.current);
          setLog((l) => [...l.slice(-7), { icon: r.success ? 'ok' : 'warn', text: `${call.name} → ${r.message}` }]);
          return JSON.stringify({ success: r.success, message: r.message });
        },
        onError: (m) => {
          setLog((l) => [...l.slice(-7), { icon: 'warn', text: `Omni：${m}` }]);
          pushModelLog({ model: omniModel.displayName, module: '天权Global Agent · Omni', status: '失败', durationMs: Math.round(performance.now() - t0), note: m.slice(0, 40) });
          omniRef.current?.close();
          omniRef.current = null;
          setOmniActive(false);
          setState('READY');
        },
      },
      { tools: omniTools },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dashscopeConfig, omniModel.modelId]);

  function clearOmniTimers(): void {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }

  const speak = useCallback((text: string) => {
    setLog((l) => [...l.slice(-7), { icon: 'sys', text }]);
    setState('SPEAKING');
    const est = Math.min(6000, Math.max(1200, text.length * 230));
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'zh-CN';
        window.speechSynthesis.speak(u);
      } catch {
        /* 静默回退为时长模拟 */
      }
    }
    later(() => {
      window.speechSynthesis?.cancel();
      if (alive.current) setState((s) => (s === 'SPEAKING' ? 'READY' : s));
    }, est);
  }, []);

  const runQueue = useCallback(() => {
    const next = () => {
      const action = queueRef.current.shift();
      if (!action) return;
      if (action.requireConfirmation) {
        setPendingAction(action);
        setState('WAITING_CONFIRMATION');
        setLog((l) => [...l.slice(-7), { icon: 'warn', text: `${action.type} 需要人工确认` }]);
        return;
      }
      setState(action.type.startsWith('delegate') || action.type.startsWith('create') ? 'EXECUTING' : 'THINKING');
      later(() => {
        const r = executeSystemAction(action, busCtx);
        setLog((l) => [...l.slice(-7), { icon: r.success ? 'ok' : 'warn', text: `${action.type} → ${r.message}` }]);
        speak(r.success ? r.message : `执行失败：${r.message}`);
        later(next, 600);
      }, 450);
    };
    next();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speak]);

  const handleUtterance = useCallback((text: string) => {
    setTranscript(text);
    setLog((l) => [...l.slice(-7), { icon: 'user', text }]);
    if (/^停|停止|别说了/.test(text)) {
      window.speechSynthesis?.cancel();
      queueRef.current = [];
      setState('READY');
      setLog((l) => [...l.slice(-7), { icon: 'sys', text: '好的，已停止播报。' }]);
      return;
    }
    setState('UNDERSTANDING');
    later(() => setState('THINKING'), 500);
    later(() => {
      const { actions } = parseUtterance(text);
      if (actions.length === 0) {
        speak('抱歉，演示环境暂未理解这条指令，可试试：打开指挥中心，或分析近一个月海淀区重复警情。');
        return;
      }
      queueRef.current = actions;
      runQueue();
    }, 900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speak, runQueue]);

  const listenDemo = () => {
    if (omniActive) {
      stopOmni();
      return;
    }
    if (omniReady) {
      startOmni(); /* 真实：Qwen3.8-Omni 实时语音（听+说+Function Calling） */
      return;
    }
    if (state === 'LISTENING') return;
    setState('LISTENING');
    setTranscript('');
    /* 演示模式：模拟 1.4s 聆听后录入指令文本框 */
    later(() => {
      const t = document.querySelector<HTMLInputElement>('#tq-orb-input');
      const text = t?.value.trim() || '天权，打开天权助手。';
      setState('UNDERSTANDING');
      handleUtterance(text);
    }, 1400);
  };

  const confirmPending = (ok: boolean) => {
    const action = pendingAction;
    setPendingAction(null);
    if (!action || !ok) {
      setState('READY');
      setLog((l) => [...l.slice(-7), { icon: 'warn', text: ok ? '' : '已取消高影响操作' }]);
      return;
    }
    setState('EXECUTING');
    later(() => {
      const r = executeSystemAction(action, busCtx);
      setLog((l) => [...l.slice(-7), { icon: r.success ? 'ok' : 'warn', text: `${action.type} → ${r.message}` }]);
      speak(r.message);
    }, 400);
  };

  const currentAgent = agents.find((a) => a.id === detailAgentId);
  const currentTask = tasks.find((t) => t.id === activeTaskId);

  const stateLabel: Record<OrbState, string> = {
    READY: 'READY · 待机', LISTENING: 'LISTENING · 聆听中', UNDERSTANDING: 'UNDERSTANDING · 理解',
    THINKING: 'THINKING · 思考', EXECUTING: 'EXECUTING · 执行', SPEAKING: 'SPEAKING · 播报',
    WAITING_CONFIRMATION: '等待人工确认', ERROR: 'ERROR · 异常',
  };

  const orbAnim =
    state === 'LISTENING' ? 'animate-pulse ring-4 ring-sky-300/60'
    : state === 'SPEAKING' ? 'ring-4 ring-amber-300/60'
    : state === 'THINKING' || state === 'UNDERSTANDING' ? 'animate-spin-slow'
    : state === 'EXECUTING' ? 'ring-4 ring-primary-300/50'
    : state === 'WAITING_CONFIRMATION' ? 'ring-4 ring-orange-400/60'
    : 'animate-pulse-slow';

  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-[90] flex flex-col items-end gap-3">
      {/* 轻量语音面板 */}
      {open && (
        <div className="pointer-events-auto w-[340px] overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-2xl backdrop-blur animate-page-in">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-primary-700 to-primary-500 text-[11px] font-bold text-white">天</span>
              <div>
                <div className="text-[12.5px] font-bold text-slate-800">天权 Global Agent</div>
                <div className="font-mono text-[9.5px] text-primary-600">{stateLabel[state]}</div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => { window.speechSynthesis?.cancel(); setState('READY'); toast('天权 · 已停止播报', 'info'); }}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-primary-300 hover:text-primary-600"
                title="停止播报"
              >
                <Square size={13} />
              </button>
              <button
                onClick={() => { setOpen(false); app.setPage('tianquan'); }}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-primary-300 hover:text-primary-600"
                title="打开完整天权助手"
              >
                <Maximize2 size={13} />
              </button>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600">
                <X size={14} />
              </button>
            </div>
          </div>

          {/* 页面感知 CurrentPageContext */}
          <div className="flex items-center gap-1.5 border-b border-slate-50 bg-slate-50/60 px-4 py-2 text-[10px] text-slate-500">
            <MapPin size={11} className="text-primary-500" />
            <span>当前页面：<b className="text-slate-700">{MODULE_LABEL[page]}</b></span>
            {currentAgent && <span>· 对象：<b className="text-slate-700">{currentAgent.name}</b></span>}
            {currentTask && <span>· 任务：<b className="text-slate-700">{currentTask.title.slice(0, 10)}</b></span>}
          </div>

          {/* 会话记录 */}
          <div className="max-h-[210px] min-h-[110px] space-y-1.5 overflow-y-auto px-4 py-3 scrollbar-thin">
            {log.length === 0 && (
              <div className="pt-6 text-center text-[11px] leading-5 text-slate-400">
                您好，我是天权，全局语音入口。<br />
                {omniReady
                  ? <span className="text-emerald-600">点麦克风开始 Omni 实时对话（直接说话即可操控系统）</span>
                  : '试试点麦克风，或用下方示例指令（配置百炼 Provider 后启用 Omni 实时对话）'}
                <br />
                <span className="text-[9.5px]">快捷键：Option/Alt + Space</span>
              </div>
            )}
            {log.map((m, i) => (
              <div key={i} className={`flex items-start gap-1.5 text-[11px] leading-4 ${m.icon === 'user' ? 'justify-end' : ''}`}>
                {m.icon === 'warn' && <ShieldAlert size={12} className="mt-0.5 shrink-0 text-orange-500" />}
                {m.icon === 'ok' && <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-emerald-500" />}
                <span className={`rounded-lg px-2 py-1 ${m.icon === 'user' ? 'bg-primary-600 text-white' : m.icon === 'warn' ? 'bg-orange-50 text-orange-700' : 'bg-slate-100 text-slate-700'}`}>
                  {m.text}
                </span>
              </div>
            ))}
          </div>

          {/* L3 人工确认卡片 */}
          {pendingAction && (
            <div className="mx-3 mb-2 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-orange-700">
                <ShieldAlert size={13} /> 高影响操作 · {pendingAction.type}
              </div>
              <div className="mt-1 text-[10.5px] leading-4 text-orange-600">该操作（Level 3）必须人工确认后才会执行。</div>
              <div className="mt-2 flex gap-2">
                <button onClick={() => confirmPending(true)} className="flex-1 rounded-lg bg-orange-500 py-1.5 text-[11px] font-semibold text-white hover:bg-orange-600">确认执行</button>
                <button onClick={() => confirmPending(false)} className="flex-1 rounded-lg border border-orange-300 py-1.5 text-[11px] font-semibold text-orange-600 hover:bg-orange-100">取消</button>
              </div>
            </div>
          )}

          {/* 转写 + 语音输入 */}
          <div className="border-t border-slate-100 px-4 py-2.5">
            {omniActive && (
              <div className="mb-1.5 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2 py-1.5 font-mono text-[10px] text-emerald-700">
                <AudioWaveform size={12} className="animate-pulse" />
                {omniModel.displayName} 实时对话中 · 直接说话 · VAD 自动断句 · 可随时插话 · 再次点击麦克风结束
              </div>
            )}
            {!omniActive && state === 'LISTENING' && (
              <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] text-sky-600">
                <Loader2 size={11} className="animate-spin" /> 正在聆听（演示模拟 ASR）…
              </div>
            )}
            <div className="flex items-center gap-2">
              <button
                onClick={listenDemo}
                disabled={(!omniReady && state === 'LISTENING') || !!pendingAction}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow ${omniActive ? 'bg-emerald-500 animate-pulse' : state === 'LISTENING' ? 'bg-sky-500 animate-pulse' : omniReady ? 'bg-gradient-to-br from-emerald-600 to-emerald-500 hover:shadow-lg' : 'bg-gradient-to-br from-primary-700 to-primary-500 hover:shadow-lg'}`}
                title={omniActive ? '结束 Omni 实时对话' : omniReady ? '开始 Qwen3.8-Omni 实时语音对话（听+说+系统操控）' : '点击说话（演示：读取输入框内容作为语音指令）'}
              >
                <Mic size={15} />
              </button>
              <input
                id="tq-orb-input"
                placeholder={omniActive ? '实时对话中 · 输入文字按 Enter 发送…' : '输入语音指令（点麦克风执行）…'}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const el = e.target as HTMLInputElement;
                    const text = el.value.trim();
                    if (!text) return;
                    el.value = '';
                    if (omniActive && omniRef.current) {
                      setLog((l) => [...l.slice(-7), { icon: 'user', text }]);
                      omniRef.current.sendText(text); /* 文字直接进 Omni 实时会话 */
                    } else {
                      handleUtterance(text);
                    }
                  }
                }}
                className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11.5px] outline-none focus:border-primary-300"
              />
            </div>
            {transcript && state !== 'LISTENING' && (
              <div className="mt-1.5 truncate text-[10px] text-slate-400">转写：{transcript}</div>
            )}
          </div>

          {/* 全局演示指令 */}
          <div className="border-t border-slate-100 px-4 py-2.5">
            <div className="mb-1.5 text-[10px] font-semibold text-slate-400">全局语音演示（Demo 1-6）</div>
            <div className="grid grid-cols-2 gap-1.5">
              {QUICK_DEMOS.map((d) => (
                <button
                  key={d.label}
                  onClick={() => handleUtterance(d.utterance)}
                  disabled={!!pendingAction}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-left text-[10.5px] text-slate-600 hover:border-primary-300 hover:text-primary-700 disabled:opacity-50"
                >
                  <ChevronRight size={10} className="shrink-0 text-primary-400" />
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 悬浮球 */}
      <button
        onClick={() => setOpen((v) => !v)}
        className={`pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-primary-700 via-primary-600 to-amber-400 text-white shadow-xl transition-transform hover:scale-105 ${orbAnim}`}
        title="天权 Global Agent（Option/Alt + Space）"
      >
        <span className="text-[15px] font-bold tracking-tight drop-shadow">天权</span>
      </button>
    </div>
  );
}
