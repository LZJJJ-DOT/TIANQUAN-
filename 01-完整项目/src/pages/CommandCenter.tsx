import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus, Search, Star, Play, Pause, UserPlus, SlidersHorizontal, Network, Download,
  Send, X, Users, Gauge, Zap, RefreshCw, ChevronRight,
  ShieldCheck, Clock, FileUp, Sparkles, Bot, CheckSquare, Square,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useTaskPlayback } from '../hooks/useTaskPlayback';
import { PlaybackCtx } from '../components/chat/PlaybackContext';
import { MessageItem, TypingIndicator } from '../components/chat/Messages';
import TaskFlowGraph from '../components/flow/TaskFlowGraph';
import {
  getScriptForTask, confirmFollowUps, buildAgentJoinMsgs, buildUserReplyMsgs, QUICK_CHIPS,
} from '../scripts/demoScripts';
import { plainText, COMMAND_SYSTEM_PROMPT } from '../llm/zhipuClient';
import { chatLogged } from '../llm/llmService';
import { AgentAvatar, RunStatusBadge, StatusBadge } from '../components/common';
import type { CardSpec, FlowNodeStatus, ScriptMsg, TaskRecord, TaskScript } from '../types';

const msgTime = (idx: number) => {
  const d = new Date(2026, 8, 18, 9, 32 + idx * 2);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export default function CommandCenter() {
  const { tasks, activeTaskId, setActiveTaskId, playToken, agents, addTask, updateTask, publishAgent, toast, apiReady, apiConfig, pushModelLog } = useApp();
  const [filter, setFilter] = useState<'all' | 'running' | 'done' | 'fav'>('all');
  const [search, setSearch] = useState('');
  const [rightTab, setRightTab] = useState<'flow' | 'status'>('flow');
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [addAgentOpen, setAddAgentOpen] = useState(false);
  const [interveneOpen, setInterveneOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [input, setInput] = useState('');
  const [replayTick, setReplayTick] = useState(0);
  const seqRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const task = useMemo(() => tasks.find((t) => t.id === activeTaskId) ?? tasks[0], [tasks, activeTaskId]);

  /* 支持 #/command?task=xxx 深链定位任务 */
  useEffect(() => {
    const m = window.location.hash.match(/[?&]task=([\w-]+)/);
    if (m && tasks.some((t) => t.id === m[1])) setActiveTaskId(m[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const script = useMemo(() => {
    if (!task) return null;
    return getScriptForTask(task);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.id, task?.desc, task?.agents.join(',')]);

  const initialMode: 'start' | 'all' = task?.demo || task?.status !== 'done' ? 'start' : 'all';
  const playSignal = playToken + replayTick;

  const engine = useTaskPlayback(script, playSignal, initialMode, (s) => {
    if (task) {
      updateTask(task.id, {
        status: 'done', progress: 100, phase: '已完成',
        duration: s.finalStats.duration, result: '任务完成，报告已生成（演示）',
      });
      toast('✅ 任务执行完成，结果已归档');
    }
  });

  /* 进度回写任务列表 */
  useEffect(() => {
    if (!task || (!engine.playing && !engine.waitingConfirm)) return;
    updateTask(task.id, {
      progress: engine.progress,
      phase: engine.phase,
      status: engine.waitingConfirm ? 'confirm' : 'running',
      duration: engine.waitingConfirm ? '进行中' : '进行中',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine.progress, engine.phase, engine.waitingConfirm]);

  /* 自动滚动到底部 */
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [engine.visible.length, engine.typingAgentId]);

  const handleConfirm = (publish = false) => {
    if (!engine.waitingConfirm) {
      toast('当前没有待确认事项', 'info');
      return;
    }
    if (publish) {
      publishAgent('repeat-alert');
      toast('🚀 「重复警情分析助手」已发布至智能体广场');
    } else {
      toast('✅ 人工确认通过，任务继续');
    }
    engine.confirm(confirmFollowUps(task!.id, publish));
    updateTask(task!.id, { status: 'done', phase: '已完成', progress: 100, duration: script?.finalStats.duration ?? '已完成' });
  };

  const emit = (action: string) => {
    switch (action) {
      case 'viewReport':
      case 'viewDetail':
      case 'exportReport':
        setReportOpen(true);
        break;
      case 'viewChain':
        setRightTab('flow');
        toast('已在右侧展示任务执行链', 'info');
        break;
      case 'confirm':
        handleConfirm(false);
        break;
      case 'publish':
        handleConfirm(true);
        break;
      case 'reject':
        toast('已驳回：请通过「人工干预」说明修改要求（演示）', 'warn');
        break;
    }
  };
  /* emit 永远指向最新渲染的闭包，避免 memo 上下文持有过期状态 */
  const emitRef = useRef(emit);
  emitRef.current = emit;

  const sendInput = () => {
    const text = input.trim();
    if (!text || !task) return;
    setInput('');
    /* 演示开关关闭且已配置 Key：真实调用智谱大模型生成总控回复 */
    if (apiReady && apiConfig) {
      engine.appendMessages([{ id: `ru-${++seqRef.current}`, from: 'user', delay: 60, text }]);
      engine.appendMessages([{
        id: `rm-${++seqRef.current}`, from: 'agent', agentId: 'master', delay: 900,
        text: `正在真实调用智谱大模型 ${apiConfig.chatModel} 生成回复…`,
      }]);
      chatLogged(apiConfig, {
        messages: [
          { role: 'system', content: COMMAND_SYSTEM_PROMPT },
          { role: 'user', content: `当前任务：${task.title}。任务描述：${task.desc}\n用户指令：${text}` },
        ],
        useWebSearch: true,
      }, { module: '指挥中心', log: pushModelLog })
        .then((r) => {
          engine.appendMessages([{ id: `rm-${++seqRef.current}`, from: 'agent', agentId: 'master', delay: 200, text: plainText(r.content) }]);
        })
        .catch((e: unknown) => {
          engine.appendMessages([{
            id: `rsys-${++seqRef.current}`, from: 'system', systemIcon: 'warn', delay: 200,
            text: `真实调用失败：${e instanceof Error ? e.message : String(e)}（可在右上角设置菜单「API 配置」检查）`,
          }]);
        });
      return;
    }
    engine.appendMessages(buildUserReplyMsgs(task.id, text, ++seqRef.current));
  };

  const listTasks = tasks.filter((t) => {
    if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
    if (filter === 'running') return t.status === 'running' || t.status === 'confirm' || t.status === 'waiting';
    if (filter === 'done') return t.status === 'done';
    if (filter === 'fav') return t.favorite;
    return true;
  });
  const demoTasks = listTasks.filter((t) => t.demo);
  const normalTasks = listTasks.filter((t) => !t.demo);

  const pbValue = useMemo(
    () => ({
      paused: engine.paused,
      speed: engine.speed,
      instant: engine.finished,
      confirmed: engine.confirmed,
      decomposeStep: engine.decomposeStep,
      emit: (action: string, _payload?: unknown) => emitRef.current(action),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [engine.paused, engine.speed, engine.finished, engine.confirmed, engine.decomposeStep],
  );

  if (!task || !script) return <div className="p-10 text-center text-slate-400">暂无任务</div>;

  const memberIds = ['master', ...task.agents];
  const members = memberIds.map((id) => agents.find((a) => a.id === id)).filter(Boolean);

  const skillLog = engine.visible.flatMap((m) =>
    (m.cards ?? [])
      .filter((c) => ['skill', 'dataQuery', 'reportGen', 'chart'].includes(c.kind))
      .map((c) => ({ title: cardTitle(c), agentId: m.agentId ?? '', idx: engine.visible.indexOf(m) })),
  );

  return (
    <div className="flex h-full min-h-0 gap-3 p-3">
      <PlaybackCtx.Provider value={pbValue}>
        {/* ============ 左：任务列表 ============ */}
        <div className="flex w-[268px] shrink-0 flex-col rounded-xl border border-slate-200 bg-white">
          <div className="p-3">
            <button
              onClick={() => setNewTaskOpen(true)}
              className="mb-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary-600 py-2 text-[13px] font-semibold text-white shadow-sm transition hover:bg-primary-700"
            >
              <Plus size={15} /> 新建任务
            </button>
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索任务…"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2 text-xs text-slate-600 outline-none placeholder:text-slate-400 focus:border-primary-300 focus:bg-white"
              />
            </div>
            <div className="mt-2 flex gap-1">
              {([['all', '全部'], ['running', '进行中'], ['done', '已完成'], ['fav', '收藏']] as const).map(([k, l]) => (
                <button
                  key={k}
                  onClick={() => setFilter(k)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                    filter === k ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2 pb-3">
            {demoTasks.length > 0 && (
              <>
                <div className="flex items-center gap-1 px-2 pb-1 pt-1 text-[11px] font-semibold text-primary-600">
                  <Sparkles size={11} /> 演示任务 · 点击一键运行
                </div>
                {demoTasks.map((t) => (
                  <TaskListItem key={t.id} task={t} active={t.id === task.id} onClick={() => setActiveTaskId(t.id)} replay />
                ))}
              </>
            )}
            {normalTasks.length > 0 && (
              <>
                <div className="flex items-center gap-1 px-2 pb-1 pt-2 text-[11px] font-semibold text-slate-400">
                  <Clock size={11} /> 历史任务
                </div>
                {normalTasks.map((t) => (
                  <TaskListItem key={t.id} task={t} active={t.id === task.id} onClick={() => setActiveTaskId(t.id)} />
                ))}
              </>
            )}
            {listTasks.length === 0 && <div className="py-8 text-center text-xs text-slate-300">无匹配任务</div>}
          </div>
        </div>

        {/* ============ 中：群聊 ============ */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
          {/* 头部 */}
          <div className="border-b border-slate-100 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <h2 className="min-w-0 truncate text-[15px] font-bold text-slate-800">{task.title}</h2>
              <RunStatusBadge status={engine.waitingConfirm ? 'confirm' : engine.finished ? 'done' : engine.paused ? 'paused' : task.status} label={engine.waitingConfirm ? '待人工确认' : engine.finished ? '已完成' : engine.paused ? '已暂停' : '执行中'} />
              {task.tag && <StatusBadge tone="violet">{task.tag}</StatusBadge>}
              <div className="ml-auto flex items-center gap-1">
                <HeadBtn icon={UserPlus} label="添加Agent" onClick={() => setAddAgentOpen(true)} />
                <HeadBtn
                  icon={engine.paused ? Play : Pause}
                  label={engine.paused ? '继续' : '暂停'}
                  onClick={() => (engine.paused ? engine.resume() : engine.pause())}
                />
                <HeadBtn icon={SlidersHorizontal} label="人工干预" onClick={() => setInterveneOpen(true)} />
                <HeadBtn icon={Network} label="任务图" onClick={() => setRightTab(rightTab === 'flow' ? 'status' : 'flow')} />
                <HeadBtn icon={Download} label="导出结果" onClick={() => setReportOpen(true)} />
              </div>
            </div>
            {/* 进度条 */}
            <div className="mt-2 flex items-center gap-3">
              <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="relative h-full rounded-full bg-gradient-to-r from-primary-500 to-primary-600 transition-all duration-700 progress-shimmer animate-shimmer"
                  style={{ width: `${engine.progress}%` }}
                />
              </div>
              <span className="shrink-0 text-[11px] tabular-nums text-slate-500">
                {engine.progress}% · {engine.phase}
              </span>
            </div>
            {/* 成员 */}
            <div className="mt-2 flex items-center gap-2">
              <div className="flex -space-x-2">
                {members.slice(0, 8).map((a) => a && <AgentAvatar key={a.id} agent={a} size={26} ring />)}
              </div>
              <span className="text-[11px] text-slate-400">{members.length} 名成员协作中（1 人 + {members.length - 1} 智能体）</span>
              <div className="ml-auto flex items-center gap-1 text-[11px] text-slate-400">
                倍速
                {[1, 2, 4].map((s) => (
                  <button
                    key={s}
                    onClick={() => engine.setSpeed(s)}
                    className={`rounded px-1.5 py-0.5 font-semibold ${engine.speed === s ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                  >
                    {s}x
                  </button>
                ))}
                <button
                  onClick={() => setReplayTick((n) => n + 1)}
                  className="ml-1 flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-primary-600 hover:bg-primary-50"
                >
                  <RefreshCw size={11} /> 重新演示
                </button>
              </div>
            </div>
          </div>

          {/* 消息区 */}
          <div ref={scrollRef} className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#F7F9FC] px-5 py-4">
            <div className="flex justify-center">
              <span className="rounded-full bg-slate-200/70 px-3 py-1 text-[10.5px] text-slate-400">
                任务创建于 {task.createdAt} · 发起人：{task.creator} · 本群由公安总控智能体管理
              </span>
            </div>
            {engine.visible.map((m, i) => (
              <MessageItem key={m.id} msg={m} time={msgTime(i)} />
            ))}
            {engine.typingAgentId && <TypingIndicator agentId={engine.typingAgentId} />}
            {engine.waitingConfirm && !engine.typingAgentId && (
              <div className="flex justify-center py-1">
                <span className="animate-pulse rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-medium text-amber-600">
                  ⏸ 任务已暂停 · 等待人工确认后继续
                </span>
              </div>
            )}
          </div>

          {/* 输入区 */}
          <div className="border-t border-slate-100 px-4 py-3">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {QUICK_CHIPS.map((c) => (
                <button
                  key={c}
                  onClick={() => setInput(c)}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-500 transition hover:border-primary-300 hover:text-primary-600"
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendInput();
                  }
                }}
                rows={2}
                placeholder="给公安总控智能体下达任务或补充指令…（Enter 发送）"
                className="scrollbar-thin min-h-[44px] flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[13px] text-slate-700 outline-none placeholder:text-slate-400 focus:border-primary-300 focus:bg-white"
              />
              <button
                onClick={sendInput}
                className="flex h-[44px] w-[76px] shrink-0 items-center justify-center gap-1 rounded-xl bg-primary-600 text-[13px] font-semibold text-white transition hover:bg-primary-700"
              >
                <Send size={14} /> 发送
              </button>
            </div>
          </div>
        </div>

        {/* ============ 右：执行图 / 状态 ============ */}
        <div className="flex w-[330px] shrink-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex border-b border-slate-100">
            {([['flow', '任务执行图', Network], ['status', '当前执行状态', Gauge]] as const).map(([k, l, Ic]) => (
              <button
                key={k}
                onClick={() => setRightTab(k)}
                className={`flex flex-1 items-center justify-center gap-1.5 py-2.5 text-[12.5px] font-semibold transition ${
                  rightTab === k ? 'border-b-2 border-primary-600 text-primary-700' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <Ic size={14} /> {l}
              </button>
            ))}
          </div>
          {rightTab === 'flow' ? (
            <>
              <div className="min-h-0 flex-1">
                <TaskFlowGraph nodes={script.flow.nodes} edges={script.flow.edges} statuses={engine.nodeStatus} />
              </div>
              <div className="flex items-center justify-center gap-3 border-t border-slate-100 py-2 text-[10.5px] text-slate-400">
                {[['bg-slate-300', '等待'], ['bg-primary-500', '执行中'], ['bg-emerald-500', '完成'], ['bg-amber-400', '待确认']].map(([c, l]) => (
                  <span key={l} className="flex items-center gap-1">
                    <span className={`h-2 w-2 rounded-full ${c}`} /> {l}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-slate-700">当前阶段</span>
                  <StatusBadge tone="blue" dot pulse={engine.playing}>{engine.phase}</StatusBadge>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5 text-[12px] leading-5 text-slate-500">
                  {engine.playing && '各子智能体按计划执行中，总控持续跟踪状态…'}
                  {engine.waitingConfirm && '任务在人工确认节点暂停，等待操作。'}
                  {engine.finished && '全部子任务完成，执行轨迹已沉淀。'}
                  {!engine.playing && !engine.waitingConfirm && !engine.finished && '任务待启动，点击「重新演示」运行。'}
                </div>
              </div>
              <div>
                <div className="mb-1.5 text-[12px] font-semibold text-slate-700">子任务进度</div>
                <div className="grid grid-cols-4 gap-2">
                  {([['总任务', engine.stats.total, 'text-slate-800'], ['已完成', engine.stats.done, 'text-emerald-600'], ['执行中', engine.stats.running, 'text-primary-600'], ['等待', engine.stats.waiting, 'text-slate-400']] as const).map(([l, v, c]) => (
                    <div key={l} className="rounded-lg bg-slate-50 px-2 py-2 text-center">
                      <div className={`text-[17px] font-bold tabular-nums ${c}`}>{v}</div>
                      <div className="text-[10px] text-slate-400">{l}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1.5 text-[12px] font-semibold text-slate-700">参与智能体</div>
                <div className="space-y-1.5">
                  {members.map(
                    (a) =>
                      a && (
                        <div key={a.id} className="flex items-center gap-2.5 rounded-lg border border-slate-100 px-2.5 py-1.5">
                          <AgentAvatar agent={a} size={28} showStatus />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[12px] font-medium text-slate-700">{a.name}</div>
                            <div className="truncate text-[10.5px] text-slate-400">{a.role}</div>
                          </div>
                          <AgentStateBadge status={engine.nodeStatus[`n-${a.id}`] ?? (a.id === 'master' ? 'running' : 'waiting')} />
                        </div>
                      ),
                  )}
                </div>
              </div>
              <div>
                <div className="mb-1.5 flex items-center gap-1 text-[12px] font-semibold text-slate-700">
                  <Zap size={12} className="text-amber-500" /> Skill 调用日志
                </div>
                <div className="space-y-1">
                  {skillLog.length === 0 && <div className="rounded-lg bg-slate-50 px-3 py-3 text-center text-[11px] text-slate-300">暂无调用</div>}
                  {skillLog.map((s, i) => {
                    const ag = agents.find((a) => a.id === s.agentId);
                    return (
                      <div key={i} className="flex items-center gap-2 rounded-lg border border-slate-100 bg-white px-2.5 py-1.5">
                        {ag ? <AgentAvatar agent={ag} size={20} /> : <Bot size={14} className="text-slate-400" />}
                        <span className="min-w-0 flex-1 truncate text-[11.5px] text-slate-600">{s.title}</span>
                        <span className="shrink-0 font-mono text-[10px] text-slate-400">{msgTime(s.idx)}</span>
                        <StatusBadge tone="green">成功</StatusBadge>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </PlaybackCtx.Provider>

      {/* ============ 弹窗 ============ */}
      {newTaskOpen && <NewTaskModal onClose={() => setNewTaskOpen(false)} onCreate={(t) => {
        const id = addTask(t);
        setNewTaskOpen(false);
        toast('🚀 任务已创建，公安总控智能体开始组队执行');
        setActiveTaskId(id);
        setReplayTick((n) => n + 1);
      }} />}
      {addAgentOpen && <AddAgentModal task={task} onClose={() => setAddAgentOpen(false)} onAdd={(agentId) => {
        updateTask(task.id, { agents: [...task.agents, agentId] });
        engine.appendMessages(buildAgentJoinMsgs(task.id, agentId, ++seqRef.current));
        setAddAgentOpen(false);
        toast('已邀请该智能体加入任务群聊');
      }} />}
      {interveneOpen && <InterveneModal onClose={() => setInterveneOpen(false)} onSend={(text) => {
        engine.appendMessages([
          { id: `iv-${++seqRef.current}-0`, from: 'user', delay: 60, text },
          { id: `iv-${++seqRef.current}-1`, from: 'agent', agentId: 'master', delay: 1100, text: `收到人工干预指令：「${text}」。已通知相关智能体按要求调整，调整过程将在群聊中同步展示。` },
        ]);
        setInterveneOpen(false);
        toast('已下发人工干预指令', 'info');
      }} />}
      {reportOpen && <ReportModal task={task} script={script} onClose={() => setReportOpen(false)} />}
    </div>
  );
}

/* ================= 小组件 ================= */
function HeadBtn({ icon: Icon, label, onClick }: { icon: typeof Plus; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-600"
    >
      <Icon size={13} /> <span className="hidden xl:inline">{label}</span>
    </button>
  );
}

function AgentStateBadge({ status }: { status: FlowNodeStatus }) {
  if (status === 'done') return <StatusBadge tone="green">完成</StatusBadge>;
  if (status === 'running') return <StatusBadge tone="blue" dot pulse>执行中</StatusBadge>;
  if (status === 'confirm') return <StatusBadge tone="amber" dot>待确认</StatusBadge>;
  if (status === 'error') return <StatusBadge tone="red">异常</StatusBadge>;
  return <StatusBadge tone="gray">等待</StatusBadge>;
}

function TaskListItem({ task, active, onClick, replay }: { task: TaskRecord; active: boolean; onClick: () => void; replay?: boolean }) {
  const { agents, toggleFavorite } = useApp();
  const mem = task.agents.slice(0, 4).map((id) => agents.find((a) => a.id === id)).filter(Boolean);
  return (
    <div
      onClick={onClick}
      className={`group mb-1 cursor-pointer rounded-xl border px-2.5 py-2 transition ${
        active ? 'border-primary-300 bg-primary-50/70 shadow-sm' : 'border-transparent hover:bg-slate-50'
      }`}
    >
      <div className="flex items-center gap-1.5">
        {replay && <Play size={11} className="shrink-0 text-primary-500" />}
        <span className={`min-w-0 flex-1 truncate text-[12.5px] font-semibold ${active ? 'text-primary-800' : 'text-slate-700'}`}>{task.title}</span>
        <button
          onClick={(e) => { e.stopPropagation(); toggleFavorite(task.id); }}
          className="shrink-0"
        >
          <Star size={13} className={task.favorite ? 'fill-amber-400 text-amber-400' : 'text-slate-300 opacity-0 transition group-hover:opacity-100'} />
        </button>
      </div>
      <div className="mt-1.5 flex items-center gap-1.5">
        <RunStatusBadge status={task.status} label={task.status === 'confirm' ? '待确认' : task.status === 'running' ? '执行中' : task.status === 'waiting' ? '等待中' : task.status === 'done' ? '已完成' : task.status} />
        <span className="text-[10.5px] text-slate-400">{task.createdAt.slice(5)}</span>
        <div className="ml-auto flex -space-x-1.5">
          {mem.map((a) => a && (
            <div key={a.id} className="rounded-lg ring-1 ring-white">
              <AgentAvatar agent={a} size={18} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ================= 新建任务弹窗 ================= */
const DB_OPTIONS = ['警情库', '案件库', '人员库', '车辆库', '文档库', '视频库', '法规库', '历史事件库'];

function autoPick(desc: string): string[] {
  const picked = new Set<string>();
  const has = (...ks: string[]) => ks.some((k) => desc.includes(k));
  if (has('材料', '卷宗', '笔录', '文档')) picked.add('case-material');
  if (has('视频', '监控', '画面')) picked.add('video');
  if (has('照片', '录音', '多模态')) picked.add('multimodal');
  if (has('趋势', '统计', '查询', '数据', '分析')) picked.add('data');
  if (has('关联', '图谱', '关系')) picked.add('case-link');
  if (has('法规', '规范', '依据')) picked.add('law');
  if (has('库', '跨库', 'FDE')) picked.add('fde');
  if (has('报告', '情况说明', '总结') || picked.size === 0) picked.add('report');
  if (picked.size === 0) picked.add('case-material');
  return [...picked];
}

function NewTaskModal({ onClose, onCreate }: { onClose: () => void; onCreate: (t: Omit<TaskRecord, 'id'>) => void }) {
  const { agents } = useApp();
  const [mode, setMode] = useState<'auto' | 'manual'>('auto');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [files, setFiles] = useState<string[]>([]);
  const [dbs, setDbs] = useState<string[]>(['警情库']);
  const [picked, setPicked] = useState<string[]>([]);
  const candidates = agents.filter((a) => a.published && !a.isMaster);

  const submit = () => {
    const t = title.trim() || '未命名协同任务';
    const d = desc.trim() || t;
    const agentIds = mode === 'auto' ? autoPick(d) : picked;
    onCreate({
      title: t, desc: d, creator: '张警官', master: 'master',
      agents: agentIds.length ? agentIds : ['case-material', 'data', 'report'],
      status: 'running', createdAt: '2026-09-18 09:45', duration: '进行中', result: '多智能体协作中',
      progress: 0, phase: '任务创建', favorite: false, tag: mode === 'auto' ? '自动组队' : '手动组队',
    });
  };

  return (
    <Modal onClose={onClose} title="新建协同任务" width="560px">
      <div className="grid gap-3.5">
        <Field label="任务名称">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例如：某警情综合研判" className="inp" />
        </Field>
        <Field label="任务描述">
          <textarea
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            rows={3}
            placeholder="描述任务目标，例如：分析这起警情的所有信息，结合材料与视频整理时间线，并生成情况报告。"
            className="inp resize-none"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3.5">
          <Field label="上传文件（模拟）">
            <div className="flex flex-wrap gap-1.5">
              {['现场照片.zip', '询问笔录.pdf', '监控视频.mp4'].map((f) => (
                <button
                  key={f}
                  onClick={() => setFiles((fs) => (fs.includes(f) ? fs.filter((x) => x !== f) : [...fs, f]))}
                  className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] transition ${
                    files.includes(f) ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-slate-200 bg-white text-slate-500 hover:border-primary-200'
                  }`}
                >
                  <FileUp size={11} /> {f} {files.includes(f) && '✓'}
                </button>
              ))}
            </div>
          </Field>
          <Field label="选择数据源">
            <div className="flex flex-wrap gap-1">
              {DB_OPTIONS.map((d) => (
                <button
                  key={d}
                  onClick={() => setDbs((ds) => (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d]))}
                  className={`rounded-md border px-1.5 py-0.5 text-[11px] transition ${
                    dbs.includes(d) ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-500 hover:border-emerald-200'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </Field>
        </div>

        <div>
          <div className="mb-1.5 flex rounded-lg bg-slate-100 p-1">
            {([['auto', '模式一：自动组队（推荐）'], ['manual', '模式二：手动组队']] as const).map(([k, l]) => (
              <button
                key={k}
                onClick={() => setMode(k)}
                className={`flex-1 rounded-md py-1.5 text-[12px] font-semibold transition ${mode === k ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-500'}`}
              >
                {l}
              </button>
            ))}
          </div>
          {mode === 'auto' ? (
            <div className="rounded-lg border border-primary-100 bg-primary-50/50 px-3 py-2.5 text-[12px] leading-5 text-slate-600">
              <div className="mb-1 flex items-center gap-1 font-semibold text-primary-700">
                <ShieldCheck size={13} /> 公安总控智能体将自动判断所需能力
              </div>
              {desc.trim() ? (
                <>根据任务描述，预计自动选择：
                  <span className="font-semibold text-primary-700">{autoPick(desc).map((id) => agents.find((a) => a.id === id)?.short ?? id).join('、')}</span> Agent
                </>
              ) : (
                '输入任务描述后，系统将展示预计组队方案。'
              )}
            </div>
          ) : (
            <div className="max-h-44 overflow-y-auto scrollbar-thin rounded-lg border border-slate-200 p-2">
              <div className="grid grid-cols-2 gap-1.5">
                {candidates.map((a) => {
                  const on = picked.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      onClick={() => setPicked((p) => (on ? p.filter((x) => x !== a.id) : [...p, a.id]))}
                      className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition ${on ? 'border-primary-300 bg-primary-50' : 'border-slate-200 hover:border-primary-200'}`}
                    >
                      {on ? <CheckSquare size={14} className="shrink-0 text-primary-600" /> : <Square size={14} className="shrink-0 text-slate-300" />}
                      <AgentAvatar agent={a} size={22} />
                      <span className="min-w-0 truncate text-[11.5px] font-medium text-slate-700">{a.short}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-[12.5px] font-medium text-slate-500 hover:bg-slate-50">取消</button>
          <button
            onClick={submit}
            className="flex items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-primary-700"
          >
            <Users size={14} /> 创建任务群
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ================= 添加 Agent 弹窗 ================= */
function AddAgentModal({ task, onClose, onAdd }: { task: TaskRecord; onClose: () => void; onAdd: (agentId: string) => void }) {
  const { agents } = useApp();
  const candidates = agents.filter((a) => a.published && !a.isMaster && !task.agents.includes(a.id));
  return (
    <Modal onClose={onClose} title="邀请智能体加入任务群" width="480px">
      <div className="mb-3 text-[12px] text-slate-500">像拉群一样，为当前任务临时增补专业智能体（将立即为其分配子任务）：</div>
      <div className="max-h-72 space-y-1.5 overflow-y-auto scrollbar-thin">
        {candidates.map((a) => (
          <div key={a.id} className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2 hover:border-primary-200">
            <AgentAvatar agent={a} size={34} showStatus />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12.5px] font-semibold text-slate-700">{a.name}</div>
              <div className="truncate text-[11px] text-slate-400">{a.role} · 绑定 {a.skills.length} 个 Skill</div>
            </div>
            <button onClick={() => onAdd(a.id)} className="flex items-center gap-1 rounded-lg bg-primary-600 px-2.5 py-1 text-[11.5px] font-medium text-white hover:bg-primary-700">
              <UserPlus size={12} /> 邀请
            </button>
          </div>
        ))}
      </div>
    </Modal>
  );
}

/* ================= 人工干预弹窗 ================= */
function InterveneModal({ onClose, onSend }: { onClose: () => void; onSend: (text: string) => void }) {
  const presets = [
    '重点核验视频 01:32 时间点的定性表述',
    '补充查询涉事车辆近 7 天过车记录',
    '报告中补充处置依据的条款原文',
    '调整报告结构：先结论、后分析',
  ];
  const [text, setText] = useState(presets[0]);
  return (
    <Modal onClose={onClose} title="人工干预" width="480px">
      <div className="mb-2 text-[12px] text-slate-500">向任务群下发人工指令，总控智能体将协调相关智能体执行：</div>
      <div className="mb-2 space-y-1">
        {presets.map((p) => (
          <button
            key={p}
            onClick={() => setText(p)}
            className={`block w-full rounded-lg border px-3 py-1.5 text-left text-[12px] transition ${text === p ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-slate-200 text-slate-600 hover:border-primary-200'}`}
          >
            {p}
          </button>
        ))}
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} className="inp mb-3 resize-none" />
      <div className="flex justify-end gap-2">
        <button onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-[12.5px] font-medium text-slate-500 hover:bg-slate-50">取消</button>
        <button onClick={() => onSend(text)} className="rounded-lg bg-primary-600 px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-primary-700">下发指令</button>
      </div>
    </Modal>
  );
}

/* ================= 报告弹窗 ================= */
function ReportModal({ task, script, onClose }: { task: TaskRecord; script: TaskScript; onClose: () => void }) {
  const { agents } = useApp();
  const cards = script.msgs.flatMap((m) => m.cards ?? []);
  const timeline = cards.find((c) => c.kind === 'timeline') as Extract<CardSpec, { kind: 'timeline' }> | undefined;
  const citation = cards.find((c) => c.kind === 'citation') as Extract<CardSpec, { kind: 'citation' }> | undefined;
  const skillWithStats = cards.find((c) => c.kind === 'skill' && c.resultStats) as Extract<CardSpec, { kind: 'skill' }> | undefined;
  const dataQ = cards.find((c) => c.kind === 'dataQuery' && (c.relation || c.table)) as Extract<CardSpec, { kind: 'dataQuery' }> | undefined;
  const st = script.finalStats;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-6" onClick={onClose}>
      <div className="print-area max-h-full w-[760px] overflow-y-auto scrollbar-thin rounded-2xl bg-white shadow-pop" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-6 py-3 backdrop-blur">
          <span className="text-[13px] font-semibold text-slate-600">情况报告 · 预览</span>
          <div className="flex gap-2 print:hidden">
            <button onClick={() => window.print()} className="flex items-center gap-1 rounded-lg bg-primary-600 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-primary-700">
              <Download size={13} /> 导出 / 打印
            </button>
            <button onClick={onClose} className="rounded-lg border border-slate-200 px-3 py-1.5 text-[12px] text-slate-500 hover:bg-slate-50">关闭</button>
          </div>
        </div>
        <div className="px-8 py-6">
          <div className="mb-5 border-b-2 border-primary-600 pb-4 text-center">
            <div className="text-[19px] font-bold tracking-wide text-slate-800">智能协同任务情况报告（初稿）</div>
            <div className="mt-2 flex justify-center gap-5 text-[11px] text-slate-400">
              <span>编号：BJGA-2026-0918-001</span>
              <span>密级：内部（演示）</span>
              <span>生成：2026-09-18 09:36</span>
              <span>拟稿：多智能体协同平台</span>
            </div>
          </div>

          <Section title="一、事件概要">
            围绕「{task.title}」，由公安总控智能体组织 {st.agentCount} 个专业智能体协同完成。任务执行耗时 {st.duration}，调用 Skill {st.skillCount} 次，访问 {st.dataSourceCount} 类数据源，
            处理文档 {st.docCount} 份、视频 {st.videoCount} 段。经多智能体交叉分析，事件脉络已基本清晰，相关事实均附数据与知识来源，供人工审核确认。（演示数据）
          </Section>

          <Section title="二、关键时间线">
            {timeline ? (
              <table className="w-full border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-400">
                    <th className="py-1.5 pr-3 font-medium">时间点</th>
                    <th className="py-1.5 font-medium">事件</th>
                  </tr>
                </thead>
                <tbody>
                  {timeline.events.map((e) => (
                    <tr key={e.time} className="border-b border-slate-100">
                      <td className="py-1.5 pr-3 font-mono font-semibold text-primary-700">{e.time}</td>
                      <td className={`py-1.5 ${e.highlight ? 'font-medium text-amber-700' : 'text-slate-600'}`}>{e.label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-[12.5px] leading-6 text-slate-600">本任务未涉及视频时间线分析，事件过程以材料与数据研判结果为准。</p>
            )}
          </Section>

          <Section title="三、材料摘要">
            {skillWithStats?.resultStats ? (
              <div className="flex flex-wrap gap-2">
                {skillWithStats.resultStats.map((s) => (
                  <span key={s.label} className="rounded-lg bg-slate-50 px-3 py-1.5 text-[12px] text-slate-600">
                    {s.label}：<b className="text-primary-700">{s.value}</b>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[12.5px] leading-6 text-slate-600">本任务未涉及卷宗材料解析。</p>
            )}
          </Section>

          <Section title="四、数据关联情况">
            {dataQ?.relation ? (
              <ul className="space-y-1.5">
                {dataQ.relation.items.map((it) => (
                  <li key={it.name} className="flex items-center gap-2 text-[12.5px] text-slate-600">
                    <ChevronRight size={13} className="text-primary-500" /> {it.name}
                    <span className="rounded bg-primary-50 px-1.5 py-px text-[11px] text-primary-600">{it.rel}</span>
                  </li>
                ))}
              </ul>
            ) : dataQ?.resultNote ? (
              <p className="text-[12.5px] leading-6 text-slate-600">{dataQ.resultNote}。全部结果可通过统一数据空间溯源。</p>
            ) : (
              <p className="text-[12.5px] leading-6 text-slate-600">本任务以知识检索与文档分析为主，未执行跨库关联查询。</p>
            )}
          </Section>

          <Section title="五、依据与规范（模拟）">
            {citation ? (
              <ol className="list-decimal space-y-1 pl-5 text-[12.5px] leading-6 text-slate-600">
                {citation.items.map((it) => (
                  <li key={it.name}>
                    {it.name}（适用：{it.scope}；出处：{it.source}）
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-[12.5px] leading-6 text-slate-600">本任务未触发法规检索。</p>
            )}
          </Section>

          <Section title="六、需人工核验内容">
            <ul className="list-disc space-y-1 pl-5 text-[12.5px] leading-6 text-slate-600">
              <li>材料中 2 处时间表述存在出入（21:35 / 21:53），需以原始笔录为准核定；</li>
              <li>视频 01:32「快速移动/肢体接触」仅为事件发现结果，性质需人工认定；</li>
              <li>历史关联记录仅作研判参考，采用前需按规范复核。</li>
            </ul>
          </Section>

          <Section title="七、下一步工作建议">
            <ul className="list-disc space-y-1 pl-5 text-[12.5px] leading-6 text-slate-600">
              <li>按第 2、5 节所列依据开展后续处置，并按规范固定证据；</li>
              <li>对重复报警主体开展回访，防范纠纷升级；</li>
              <li>本报告经确认后归档，执行轨迹将沉淀用于同类任务优化。</li>
            </ul>
          </Section>

          <div className="mt-6 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
            <div className="mb-1.5 text-[11.5px] font-semibold text-slate-500">任务执行信息</div>
            <div className="flex flex-wrap items-center gap-2">
              {task.agents.map((id) => {
                const a = agents.find((x) => x.id === id);
                return a ? (
                  <span key={id} className="flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600">
                    <AgentAvatar agent={a} size={16} /> {a.name}
                  </span>
                ) : null;
              })}
              <span className="text-[11px] text-slate-400">Skill 调用 {st.skillCount} 次 · 数据源 {st.dataSourceCount} 类 · 耗时 {st.duration}</span>
            </div>
            <div className="mt-2 text-[10.5px] leading-4 text-slate-400">
              声明：本报告由北京公安多智能体协同平台（演示环境）自动生成，全部数据为本地模拟，不涉及真实警务信息；正式使用须经人工审核确认。
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <div className="mb-2 flex items-center gap-2">
        <span className="h-4 w-[3px] rounded bg-primary-600" />
        <span className="text-[13.5px] font-bold text-slate-700">{title}</span>
      </div>
      <div className="pl-2 text-[12.5px] leading-6 text-slate-600">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-[12px] font-semibold text-slate-600">{label}</div>
      {children}
    </div>
  );
}

function Modal({ children, onClose, title, width = '520px' }: { children: React.ReactNode; onClose: () => void; title: string; width?: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-6" onClick={onClose}>
      <div className="max-h-[88vh] w-full overflow-y-auto scrollbar-thin rounded-2xl bg-white p-5 shadow-pop animate-msg-in" style={{ maxWidth: width }} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <span className="text-[15px] font-bold text-slate-800">{title}</span>
          <button onClick={onClose} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function cardTitle(c: CardSpec): string {
  if ('title' in c && c.title) return c.title;
  if (c.kind === 'final') return '任务完成汇总';
  if (c.kind === 'confirm') return '人工确认';
  return '调用';
}
