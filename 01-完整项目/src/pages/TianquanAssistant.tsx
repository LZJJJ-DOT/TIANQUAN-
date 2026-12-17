import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioWaveform, Mic, Play, Pause, Square, RotateCcw, Radio, Sparkles, Zap,
  Database, Bot, Activity, ChevronRight, Volume2, ShieldCheck, Gauge, ShieldAlert,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { PlaybackCtx } from '../components/chat/PlaybackContext';
import { MessageItem } from '../components/chat/Messages';
import { AgentAvatar } from '../components/common';
import { useVoiceSession } from '../voice/useVoiceSession';
import { QUICK_COMMANDS, VOICE_STATES, VOICE_STATE_LABEL, type VoiceState } from '../voice/tianquanScripts';

const STATE_HINT: Record<VoiceState, string> = {
  READY: '点击语音球开始说话 · 或按住 Space 说话',
  LISTENING: '正在聆听您的指令……再次点击语音球结束',
  UNDERSTANDING: '正在识别语音……',
  THINKING: '总控智能体正在理解与拆解任务……',
  EXECUTING: 'AutoClaw 正在调度多个智能体协同执行……',
  SPEAKING: '天权正在播报结果 · 点击语音球可打断',
};

export default function TianquanAssistant() {
  const { agents, toast, demoMode, apiConfig, apiReady, dashscopeConfig, getModelForRole, pushModelLog, setRoleBinding } = useApp();
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [browserAsr, setBrowserAsr] = useState(false);
  const [voiceMode, setVoiceMode] = useState<'standard' | 'realtime'>('standard');
  const session = useVoiceSession({ ttsEnabled, browserAsr, demoMode, apiConfig, dashscopeConfig, getModelForRole, pushModelLog, setRoleBinding });
  const chatRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const orch = getModelForRole('orchestrator');
  const asrModel = getModelForRole('speech_recognition_realtime');
  const ttsModel = getModelForRole('speech_synthesis_realtime');

  /* 按住 Space 说话（松开停止）；播报中按下即打断 */
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      const s = sessionRef.current;
      if (s.realtimeActive) return; // Realtime 模式下由 server_vad 连续聆听，空格不干预
      if (s.state === 'SPEAKING') s.interrupt();
      else if (s.state === 'READY') s.startListening();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      e.preventDefault();
      const s = sessionRef.current;
      if (s.state === 'LISTENING') s.stopListening();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  /* 消息自动滚动 */
  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: 'smooth' });
  }, [session.messages.length, session.transcript]);

  /* 深链自动演示：#/tianquan?demo=alerts 等（不随 StrictMode 重挂载清理） */
  const bootedRef = useRef(false);
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    const m = window.location.hash.match(/[?&]demo=(\w+)/);
    const id = m?.[1];
    if (id && QUICK_COMMANDS.some((c) => c.id === id)) {
      window.setTimeout(() => sessionRef.current.runCommand(id), 1500);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emit = (action: string) => {
    switch (action) {
      case 'viewReport':
      case 'viewDetail':
      case 'exportReport':
        toast('完整报告请在「指挥中心」任务详情中查看（演示）', 'info');
        break;
      case 'viewChain':
        toast('执行链可视化请在「指挥中心」右侧查看（演示）', 'info');
        break;
      case 'confirm':
        if (sessionRef.current.pendingConfirm) sessionRef.current.confirmPlan();
        else toast('✅ 已人工确认（演示）');
        break;
      case 'reject':
        if (sessionRef.current.pendingConfirm) sessionRef.current.terminatePlan();
        else toast('已驳回（演示）', 'warn');
        break;
    }
  };

  const pbValue = useMemo(
    () => ({
      paused: false,
      speed: 1,
      instant: false,
      confirmed: false,
      decomposeStep: session.decomposeStep,
      emit,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session.decomposeStep],
  );

  const masterAgent = agents.find((a) => a.id === 'master');
  const orbAgents = useMemo(
    () =>
      session.intel.agents
        .map((id) => agents.find((a) => a.id === id))
        .filter((a): a is NonNullable<typeof a> => !!a)
        .map((a) => ({ id: a.id, short: a.short }))
        .slice(0, 5),
    [session.intel.agents, agents],
  );

  const msgTime = (idx: number) => {
    const d = new Date(2026, 8, 18, 9, 52 + idx);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  return (
    <div className="tq-root h-full min-h-0">
      <PlaybackCtx.Provider value={pbValue}>
        <div className="flex h-full min-h-0 gap-3 p-3">
          {/* ================= 左：语音助手 ================= */}
          <div className="tq-panel flex w-[300px] shrink-0 flex-col">
            {/* 不再重复模块名，仅保留轻量功能说明 */}
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 pb-3 pt-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-600 text-white shadow-sm">
                <AudioWaveform size={17} />
              </span>
              <div>
                <div className="text-[13px] font-bold text-slate-700">语音驱动 · 智能协同</div>
                <div className="tq-gold-txt mt-0.5 text-[11px] font-medium">“一声令下，智能体协同执行。”</div>
              </div>
            </div>

            {/* 语音球（浅色衬底上保持蓝色发光焦点） */}
            <div className="flex flex-col items-center px-4 pt-2">
              <div className="tq-orb-stage">
                <VoiceOrb state={session.state} volume={session.acoustic.volume} agents={orbAgents} onClick={session.orbClick} />
              </div>
              <div className="mt-2 flex items-center gap-1.5">
                <span className={`tq-state-dot tq-state-dot-${session.state}`} />
                <span className={`text-[13.5px] font-bold ${session.state === 'SPEAKING' ? 'tq-gold-txt' : 'text-primary-700'}`}>
                  {VOICE_STATE_LABEL[session.state]}
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-px font-mono text-[9.5px] text-slate-400">{session.state}</span>
              </div>
              <div className="mt-1 h-8 px-1 text-center text-[11px] leading-4 text-slate-400">{STATE_HINT[session.state]}</div>
            </div>

            {/* 实时声学参数（仅客观数值） */}
            <div className="px-4">
              <Waveform wave={session.waveRef} active={session.state === 'LISTENING' || session.state === 'SPEAKING'} />
              <div className="mt-2 grid grid-cols-5 gap-1.5 text-center">
                {[
                  ['音量', `${Math.round(session.acoustic.volume * 100)}%`],
                  ['语速', session.acoustic.speed],
                  ['基频', session.acoustic.pitch ? `${Math.round(session.acoustic.pitch)} Hz` : '—'],
                  ['输入', session.acoustic.secondsText],
                  ['VAD', session.acoustic.vad ? 'ACTIVE' : 'IDLE'],
                ].map(([l, v]) => (
                  <div key={l} className="rounded-lg border border-slate-100 bg-slate-50/70 px-1 py-1.5">
                    <div className="font-mono text-[10.5px] font-bold tabular-nums text-primary-700">{v}</div>
                    <div className="mt-0.5 text-[9px] text-slate-400">{l}</div>
                  </div>
                ))}
              </div>
              <div className="mt-1.5 text-center text-[9px] leading-3 text-slate-300">
                仅展示客观声学特征（演示模拟） · 不做任何主观推断
              </div>
            </div>

            {/* TTS 控制 */}
            <div className="mt-3 px-4">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                  <Volume2 size={12} /> 语音播报
                </span>
                <div className="flex items-center gap-2.5 text-[10px] text-slate-500">
                  <Toggle checked={ttsEnabled} onChange={() => setTtsEnabled((v) => !v)} label="TTS" />
                  {session.asrMode === 'qwen' ? (
                    <span className="flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600" title="真实模式：语音识别由千问 Qwen3-ASR-Realtime 接管">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> 千问 ASR
                    </span>
                  ) : (
                    <Toggle
                      checked={browserAsr && session.asrReal}
                      onChange={() => {
                        if (!session.asrReal) {
                          toast('当前浏览器不支持语音识别，已使用模拟识别（演示）', 'warn');
                          return;
                        }
                        setBrowserAsr((v) => !v);
                      }}
                      label="浏览器 ASR"
                    />
                  )}
                </div>
              </div>
              <div className="flex gap-1.5">
                <TtsBtn icon={RotateCcw} label="重新播报" disabled={!session.lastBroadcast} onClick={session.ttsPlay} primary />
                {session.ttsPaused ? (
                  <TtsBtn icon={Play} label="继续" disabled={session.state !== 'SPEAKING'} onClick={session.ttsPause} />
                ) : (
                  <TtsBtn icon={Pause} label="暂停" disabled={session.state !== 'SPEAKING'} onClick={session.ttsPause} />
                )}
                <TtsBtn icon={Square} label="停止" disabled={session.state !== 'SPEAKING'} onClick={session.ttsStop} />
              </div>
              {session.mockAsrNote && session.state !== 'READY' && (
                <div className="mt-1.5 text-center text-[9.5px] text-amber-600/80">当前为模拟语音识别（演示环境）</div>
              )}
            </div>

            {/* 语音模式（标准 / Realtime 实时对话） */}
            <div className="mt-3 px-4">
              <div className="mb-1.5 text-[11px] font-semibold text-slate-500">语音模式</div>
              <div className="flex rounded-lg bg-slate-100 p-1">
                <button
                  onClick={() => {
                    setVoiceMode('standard');
                    if (session.realtimeActive) session.stopRealtime();
                  }}
                  className={`flex-1 rounded-md py-1.5 text-[11.5px] font-semibold transition ${voiceMode === 'standard' && !session.realtimeActive ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-400'}`}
                >
                  标准（ASR→主模型→TTS）
                </button>
                <button
                  disabled={!session.realtimeReady}
                  title={session.realtimeReady ? 'Qwen3.8-Omni-Realtime 实时语音对话：连续聆听 · 自动断句 · 语音应答 · 可随时打断' : '需关闭演示开关，并在「模型与工具中心」配置百炼 Provider（API Key + Workspace ID）且启用 Qwen Omni Realtime'}
                  onClick={() => {
                    setVoiceMode('realtime');
                    if (!session.realtimeActive) session.startRealtime();
                  }}
                  className={`flex-1 rounded-md py-1.5 text-[11.5px] font-semibold transition ${
                    session.realtimeActive
                      ? 'bg-emerald-500 text-white shadow-sm'
                      : session.realtimeReady
                        ? 'text-emerald-600 hover:bg-white hover:shadow-sm'
                        : 'cursor-not-allowed text-slate-400/70'
                  }`}
                >
                  {session.realtimeActive ? 'Realtime · 对话中' : 'Realtime 实时对话'}
                </button>
              </div>
              {session.realtimeActive && (
                <div className="mt-1.5 text-center text-[9.5px] text-emerald-600">Qwen Omni 已连接 · 直接说话，说完自动应答 · 点击语音球结束</div>
              )}
            </div>

            {/* 快捷演示指令 */}
            <div className="mt-3 border-t border-slate-100 px-4 py-3">
              <div className="mb-2 flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                <Zap size={11} className="tq-gold-txt" /> 快捷指令{apiReady ? ' · 真实调用' : ' · 模拟语音输入'}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {QUICK_COMMANDS.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => session.runCommand(c.id)}
                    disabled={session.busy}
                    className="tq-quick-btn"
                  >
                    <Mic size={11} />
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-auto border-t border-slate-100 px-4 py-2.5 text-[9.5px] leading-4 text-slate-400">
              {session.providerName}
              <br />
              {session.asrMode === 'qwen' || session.ttsMode === 'qwen'
                ? <>识别：{session.asrMode === 'qwen' ? 'Qwen3-ASR 实时识别' : session.asrMode === 'browser' ? '浏览器识别' : '模拟识别'} · 播报：{session.ttsMode === 'qwen' ? 'Qwen3-TTS 实时合成' : session.ttsMode === 'browser' ? '浏览器合成' : '静音模拟'}</>
                : '语音 Provider：阿里云百炼（千问）· LLM Provider：智谱'}
            </div>
          </div>

          {/* ================= 中：语音交互 + 多智能体群聊 ================= */}
          <div className="tq-panel flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-50 text-primary-600">
                <AudioWaveform size={16} />
              </span>
              <div className="min-w-0">
                <div className="text-[14px] font-bold text-slate-800">天权语音会话 · 多智能体协同</div>
                <div className="truncate text-[10.5px] text-slate-400">
                  {session.intel.active ? `当前任务：${session.intel.taskName}` : '人说话 → 天权理解 → AI 团队执行 → 天权汇报'}
                </div>
              </div>
              <div className="ml-auto flex items-center gap-2">
                <span className={`rounded-full border px-2.5 py-1 text-[10.5px] font-medium ${demoMode ? 'border-slate-200 bg-slate-50 text-slate-500' : 'border-emerald-200 bg-emerald-50 text-emerald-600'}`}>
                  {demoMode ? '演示模式 · 数据均为模拟' : '真实 AI · 模拟业务数据'}
                </span>
                {apiReady && apiConfig && (
                  <span className="hidden rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10.5px] font-semibold text-amber-600 xl:inline-flex">
                    ⚡ {apiConfig.chatModel}{apiConfig.webSearch ? ' · 联网搜索' : ''}
                  </span>
                )}
                <span className={`tq-state-chip tq-state-chip-${session.state}`}>
                  <Radio size={11} /> {session.state} · {VOICE_STATE_LABEL[session.state]}
                </span>
              </div>
            </div>

            {/* 模型调用链（可观察，不含任何 Key/Token 信息） */}
            <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 bg-slate-50/50 px-5 py-2">
              <span className="shrink-0 text-[10px] font-semibold text-slate-400">模型调用链</span>
              {(
                [
                  { key: 'asr', label: asrModel.displayName, sub: asrModel.modelId, on: session.state === 'LISTENING' || session.state === 'UNDERSTANDING' },
                  { key: 'llm', label: orch.displayName, sub: '任务理解 / 拆解', on: session.state === 'THINKING' },
                  { key: 'claw', label: 'AutoClaw', sub: `${session.intel.agents.length || 0} 个 Agent`, on: session.state === 'EXECUTING' },
                  { key: 'agents', label: '专业 Agent', sub: session.intel.currentSkill ?? 'Skill / Tool / FDE', on: session.state === 'EXECUTING' },
                  { key: 'tts', label: ttsModel.displayName, sub: '精简播报', on: session.state === 'SPEAKING' },
                ] as const
              ).map((n, i) => (
                <div key={n.key} className="flex shrink-0 items-center gap-1.5">
                  {i > 0 && <ChevronRight size={11} className="text-slate-300" />}
                  <span
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 transition-colors ${
                      n.on ? 'border-primary-300 bg-primary-50 shadow-sm' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${n.on ? 'animate-pulse bg-primary-500' : 'bg-slate-300'}`} />
                    <span className={`text-[10.5px] font-semibold ${n.on ? 'text-primary-700' : 'text-slate-500'}`}>{n.label}</span>
                    <span className="hidden font-mono text-[9px] text-slate-400 lg:inline">{n.sub}</span>
                  </span>
                </div>
              ))}
            </div>

            <div ref={chatRef} className="tq-chat scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {session.messages.length === 0 && !session.transcript && (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-400">
                    <AudioWaveform size={24} />
                  </span>
                  <div className="mt-3 text-[13.5px] font-semibold text-slate-600">对天权说出您的任务</div>
                  <p className="mt-1.5 max-w-md text-[12px] leading-5 text-slate-400">
                    例如：“天权，帮我分析一下今天上午海淀区的重点警情。”
                    系统将自动完成任务理解、拆解、多智能体调度与语音播报；也可以点击下方快捷指令直接发起。
                  </p>
                </div>
              )}

              {session.messages.map((m, i) => (
                <MessageItem key={m.id} msg={m} time={msgTime(i)} mic={m.from === 'user'} />
              ))}

              {/* ASR 渐进识别气泡 */}
              {session.transcript && !session.transcriptFinal && (
                <div className="animate-msg-in flex justify-end pr-1">
                  <div className="max-w-[76%]">
                    <div className="mb-1 flex items-center justify-end gap-1.5 text-[10.5px] text-slate-400">
                      <Mic size={11} className="animate-pulse text-primary-500" />
                      <span>语音识别中</span>
                    </div>
                    <div className="rounded-xl rounded-tr-sm border border-primary-200 bg-primary-50/80 px-3.5 py-2.5 text-[13px] leading-6 text-primary-800">
                      {session.transcript}
                      <span className="tq-caret" />
                    </div>
                  </div>
                  <div className="ml-2.5 mt-5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-600 text-[10px] font-bold text-white">张</div>
                </div>
              )}
            </div>

            {/* 人工确认操作条（AgentPlan.needHumanConfirmation） */}
            {session.pendingConfirm && (
              <div className="flex items-center gap-2.5 border-t border-amber-200 bg-amber-50/70 px-5 py-2.5">
                <ShieldAlert size={15} className="shrink-0 text-amber-500" />
                <div className="min-w-0 flex-1 truncate text-[12px] text-amber-700">
                  需要人工确认：{session.pendingConfirm.reason}
                </div>
                <button onClick={session.confirmPlan} className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-amber-600">
                  确认继续
                </button>
                <button onClick={session.modifyPlan} className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11.5px] font-medium text-slate-600 hover:bg-slate-50">
                  修改任务
                </button>
                <button onClick={session.terminatePlan} className="shrink-0 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-[11.5px] font-medium text-red-500 hover:bg-red-50">
                  终止任务
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 border-t border-slate-100 px-5 py-2.5">
              <Mic size={13} className="text-slate-400" />
              {session.realtimeActive ? (
                <input
                  id="tq-realtime-text"
                  placeholder="实时对话中 · 直接说话，或在此输入文字按 Enter 发送…"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const el = e.target as HTMLInputElement;
                      const t = el.value.trim();
                      if (t) {
                        session.realtimeSendText(t);
                        el.value = '';
                      }
                    }
                  }}
                  className="h-9 flex-1 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 text-[12.5px] text-slate-700 outline-none focus:border-emerald-400"
                />
              ) : (
                <div className="flex-1 truncate rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[12px] text-slate-400">
                  {session.state === 'LISTENING' ? '正在聆听……说完后点击语音球或松开 Space' : `点击语音球或按住 Space 说话${apiReady ? '' : '（演示环境亦可用快捷指令）'}`}
                </div>
              )}
              <span className="font-mono text-[10px] text-slate-400">ASR → 大模型 → AutoClaw → TTS</span>
            </div>
          </div>

          {/* ================= 右：任务情报 MISSION INTELLIGENCE ================= */}
          <div className="tq-panel flex w-[318px] shrink-0 flex-col">
            <div className="border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-50 text-primary-600">
                  <Gauge size={14} />
                </span>
                <span className="text-[14px] font-bold text-slate-800">任务情报</span>
                <span className="ml-auto font-mono text-[9.5px] tracking-[0.14em] text-slate-400">MISSION INTELLIGENCE</span>
              </div>
            </div>

            <div className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
              {/* 当前任务 */}
              <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-slate-800">{session.intel.taskName}</span>
                  <span className={`tq-state-chip tq-state-chip-${session.state}`}>{session.state}</span>
                </div>
                <div className="mt-1 text-[11px] text-slate-400">当前阶段：{session.intel.phase}</div>
                {session.intel.total > 0 && (
                  <div className="mt-2.5">
                    <div className="mb-1 flex justify-between text-[10.5px] text-slate-500">
                      <span>执行进度</span>
                      <span className="font-mono tabular-nums">{session.intel.progress} / {session.intel.total}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-200/70">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-primary-500 to-primary-400 transition-all duration-700"
                        style={{ width: `${(session.intel.progress / Math.max(1, session.intel.total)) * 100}%` }}
                      />
                    </div>
                  </div>
                )}
                {session.intel.contextNote && (
                  <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[10.5px] leading-4 text-amber-700">
                    <Sparkles size={10} className="mr-1 inline" />
                    {session.intel.contextNote}
                  </div>
                )}
              </div>

              {/* 参与智能体 */}
              <div>
                <div className="mb-1.5 flex items-center gap-1 text-[11.5px] font-semibold text-slate-500">
                  <Bot size={12} /> 参与智能体
                </div>
                {masterAgent && (
                  <div className="mb-1.5 flex items-center gap-2.5 rounded-xl border border-slate-100 bg-white px-2.5 py-2">
                    <AgentAvatar agent={masterAgent} size={30} showStatus />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-semibold text-slate-700">{masterAgent.name}</div>
                      <div className="text-[10px] text-slate-400">任务理解 · 拆解 · 调度 · 汇总</div>
                    </div>
                    <span className={`text-[10px] font-medium ${session.intel.active ? 'text-primary-600' : 'text-slate-400'}`}>
                      {session.intel.active ? '调度中' : '待命'}
                    </span>
                  </div>
                )}
                {session.intel.agents.map((id) => {
                  const a = agents.find((x) => x.id === id);
                  if (!a) return null;
                  return (
                    <div key={id} className="mb-1.5 flex items-center gap-2.5 rounded-xl border border-slate-100 bg-white px-2.5 py-2">
                      <AgentAvatar agent={a} size={30} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[12px] font-semibold text-slate-700">{a.name}</div>
                        <div className="truncate text-[10px] text-slate-400">{a.role}</div>
                      </div>
                      <span className="text-[10px] text-emerald-500">● 在线</span>
                    </div>
                  );
                })}
                {session.intel.agents.length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-200 px-3 py-3 text-center text-[11px] text-slate-400">
                    发出语音指令后自动组建工作组
                  </div>
                )}
              </div>

              {/* 当前 Skill */}
              <div>
                <div className="mb-1.5 flex items-center gap-1 text-[11.5px] font-semibold text-slate-500">
                  <Activity size={12} /> 当前 Skill
                </div>
                <div className="space-y-1">
                  {session.intel.skills.length === 0 && (
                    <div className="rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2.5 text-center text-[11px] text-slate-400">暂无调用</div>
                  )}
                  {session.intel.skills.map((s) => {
                    const active = s === session.intel.currentSkill;
                    return (
                      <div
                        key={s}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11.5px] transition-colors ${
                          active
                            ? 'border-primary-200 bg-primary-50 font-semibold text-primary-700'
                            : 'border-slate-100 bg-white text-slate-500'
                        }`}
                      >
                        <ChevronRight size={11} className={active ? 'text-primary-500' : 'text-slate-300'} />
                        {s}
                        {active && <span className="ml-auto text-[9px] text-primary-500">执行中</span>}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 数据源 */}
              <div>
                <div className="mb-1.5 flex items-center gap-1 text-[11.5px] font-semibold text-slate-500">
                  <Database size={12} /> 当前数据源
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {session.intel.dataSources.length === 0 && <span className="text-[11px] text-slate-400">—</span>}
                  {session.intel.dataSources.map((d) => (
                    <span key={d} className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] text-emerald-700">
                      {d}
                    </span>
                  ))}
                </div>
              </div>

              {/* 实时 AI 状态 */}
              <div>
                <div className="mb-1.5 flex items-center gap-1 text-[11.5px] font-semibold text-slate-500">
                  <ShieldCheck size={12} /> 实时 AI 状态
                </div>
                <div className="space-y-0.5 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5">
                  {VOICE_STATES.map((s) => {
                    const active = s === session.state;
                    return (
                      <div key={s} className={`flex items-center gap-2 py-0.5 text-[11.5px] transition-colors ${active ? 'font-bold text-primary-700' : 'text-slate-400'}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${active ? 'tq-state-dot-pulse bg-primary-500' : 'bg-slate-300'}`} />
                        <span className="font-mono">{s}</span>
                        <span className="ml-auto">{VOICE_STATE_LABEL[s]}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 播报内容 */}
              {session.lastBroadcast && (
                <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-3">
                  <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                    <Volume2 size={11} /> 最近播报
                  </div>
                  <p className="text-[11px] leading-5 text-slate-500">{session.lastBroadcast}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </PlaybackCtx.Provider>
    </div>
  );
}

/* ==================== 语音球 ==================== */
function VoiceOrb({
  state,
  volume,
  agents,
  onClick,
}: {
  state: VoiceState;
  volume: number;
  agents: { id: string; short: string }[];
  onClick: () => void;
}) {
  const scale = 1 + Math.min(0.16, volume * 0.14);
  return (
    <button className="tq-orb-wrap" data-state={state} onClick={onClick} aria-label="天权语音球：点击说话 / 播报中点击打断">
      <span className="tq-orb-halo" />
      <span className="tq-ring r1" />
      <span className="tq-ring r2" />
      <span className="tq-wave-ring w1" />
      <span className="tq-wave-ring w2" />
      <span className="tq-wave-ring w3" />
      <span className="tq-orb" style={{ transform: `scale(${scale})` }}>
        <span className="tq-orb-swirl" />
        <span className="tq-orb-hi" />
      </span>
      {state === 'EXECUTING' &&
        agents.map((a, i) => (
          <span key={a.id} className="tq-orbit-node" style={{ ['--ang' as string]: `${i * (360 / Math.max(1, agents.length))}deg` }}>
            <span className="tq-orbit-line" />
            <span className="tq-orbit-dot" />
          </span>
        ))}
      <span className="tq-orb-mic">
        <Mic size={20} />
      </span>
    </button>
  );
}

/* ==================== 波形（canvas） ==================== */
function Waveform({ wave, active }: { wave: React.RefObject<number[]>; active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const draw = () => {
      const W = cv.width;
      const H = cv.height;
      ctx.clearRect(0, 0, W, H);
      const data = wave.current ?? [];
      const n = data.length;
      const bw = W / n;
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, 'rgba(53, 110, 232, 0.75)');
      grad.addColorStop(0.5, 'rgba(29, 82, 206, 0.9)');
      grad.addColorStop(1, 'rgba(53, 110, 232, 0.75)');
      ctx.fillStyle = grad;
      for (let i = 0; i < n; i++) {
        const v = Math.max(0.04, data[i]);
        const h = Math.max(2, v * (H - 6));
        ctx.beginPath();
        const x = i * bw + bw * 0.22;
        const w = bw * 0.56;
        const y = (H - h) / 2;
        const r = Math.min(w / 2, 2);
        ctx.roundRect(x, y, w, h, r);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [wave]);
  return (
    <div className={`tq-wave-box${active ? ' on' : ''}`}>
      <canvas ref={ref} width={252} height={44} className="w-full" />
    </div>
  );
}

/* ==================== 小控件 ==================== */
function Toggle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button onClick={onChange} className="flex items-center gap-1">
      <span className={`tq-toggle ${checked ? 'on' : ''}`}>
        <span className="tq-toggle-knob" />
      </span>
      <span className={checked ? 'text-primary-600' : 'text-slate-400'}>{label}</span>
    </button>
  );
}

function TtsBtn({
  icon: Icon,
  label,
  onClick,
  disabled,
  primary,
}: {
  icon: typeof Play;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-35 ${
        primary
          ? 'bg-primary-600 text-white hover:bg-primary-700'
          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
      }`}
    >
      <Icon size={11} /> {label}
    </button>
  );
}
