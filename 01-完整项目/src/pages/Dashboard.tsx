import { useMemo } from 'react';
import {
  Zap, ListTodo, Bot, Workflow, Database, Timer, ArrowRight, ChevronRight, Sparkles,
  ShieldCheck, GitMerge, Code2, Play, RefreshCw, Activity,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { AgentAvatar, RunStatusBadge, StatusBadge, StatTile, useCountUp, DemoBadge } from '../components/common';

const LOOP = ['数据', 'Skill', 'Agent', '多Agent协同', '业务结果', '专家反馈', '持续进化'];
const LOOP_ICONS = [Database, Workflow, Bot, Activity, ListTodo, ShieldCheck, RefreshCw];

export default function Dashboard() {
  const { agents, tasks, setPage, playTask, setActiveTaskId, toast } = useApp();
  const team = agents.filter((a) => a.published);
  const runningTasks = tasks.filter((t) => t.status === 'running' || t.status === 'confirm' || t.status === 'waiting');
  const recent = tasks.slice(0, 8);

  const kpis = [
    { icon: Zap, label: '今日智能任务', value: useCountUp(128), sub: '较昨日 +12.6%', tone: 'blue' as const },
    { icon: ListTodo, label: '运行中任务', value: useCountUp(12), sub: '含 1 项待人工确认', tone: 'amber' as const },
    { icon: Bot, label: '在线智能体', value: useCountUp(16), sub: `广场可用 ${team.length} 个`, tone: 'cyan' as const },
    { icon: Workflow, label: '今日 Skill 调用', value: useCountUp(853).toLocaleString(), sub: '成功率 96.8%', tone: 'violet' as const },
    { icon: Database, label: '今日数据查询', value: useCountUp(2846).toLocaleString(), sub: '经 FDE 统一数据空间', tone: 'green' as const },
    { icon: Timer, label: '平均任务耗时', value: <span>2<span className="text-sm font-semibold">分</span>16<span className="text-sm font-semibold">秒</span></span>, sub: '较上周 -18%', tone: 'rose' as const },
  ];

  return (
    <div className="scrollbar-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-[1440px] space-y-4 p-5">
        {/* ============ Hero ============ */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary-700 via-primary-600 to-primary-500 px-6 py-5 text-white shadow-md">
          <div className="bg-blueprint absolute inset-0 opacity-60" />
          <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 text-[13px] opacity-80">
                <Sparkles size={14} /> 2026年9月18日 星期五 · 演示环境
              </div>
              <h1 className="mt-1.5 text-[22px] font-bold">早上好，张警官 👋</h1>
              <p className="mt-1 text-[13.5px] opacity-90">
                您的 AI 团队今天已完成 <b>116</b> 个任务，<b>12</b> 个正在执行——只需要把任务告诉公安总控智能体，剩下交给团队。
              </p>
              <div className="mt-3.5 flex flex-wrap gap-2">
                <button
                  onClick={() => playTask('task-demo1')}
                  className="flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-[12.5px] font-semibold text-primary-700 shadow-sm transition hover:bg-primary-50"
                >
                  <Play size={14} /> 一键运行演示：警情综合研判
                </button>
                <button onClick={() => setPage('datafusion')} className="flex items-center gap-1.5 rounded-lg border border-white/40 px-3.5 py-2 text-[12.5px] font-medium text-white transition hover:bg-white/10">
                  <GitMerge size={14} /> FDE 数据融合演示
                </button>
                <button onClick={() => setPage('zcode')} className="flex items-center gap-1.5 rounded-lg border border-white/40 px-3.5 py-2 text-[12.5px] font-medium text-white transition hover:bg-white/10">
                  <Code2 size={14} /> 用 Zcode 创建智能体
                </button>
              </div>
            </div>
            {/* 四大支柱 */}
            <div className="hidden w-[380px] grid-cols-2 gap-2 lg:grid">
              {[
                ['Zcode', '创建和迭代智能体', Code2],
                ['AutoClaw', '组织和协同智能体', Activity],
                ['FDE', '让智能体理解公安数据', GitMerge],
                ['Skill', '沉淀业务经验为能力', Workflow],
              ].map(([k, v, Ic]) => {
                const Icon = Ic as typeof Code2;
                return (
                  <div key={k as string} className="rounded-xl border border-white/25 bg-white/10 px-3 py-2.5 backdrop-blur">
                    <div className="flex items-center gap-1.5 text-[13px] font-bold">
                      <Icon size={14} /> {k as string}
                    </div>
                    <div className="mt-0.5 text-[11px] opacity-85">{v as string}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ============ KPI ============ */}
        <div className="grid grid-cols-6 gap-3">
          {kpis.map((k) => (
            <StatTile key={k.label} icon={k.icon} label={k.label} value={k.value} sub={k.sub} tone={k.tone} />
          ))}
        </div>

        {/* ============ AI 团队 + 进行中任务 ============ */}
        <div className="grid grid-cols-3 gap-4">
          <div className="card col-span-2 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-[15px] font-semibold text-slate-800">我的 AI 智能体团队</h2>
                <p className="mt-0.5 text-xs text-slate-400">总控智能体 + {team.length - 1} 个专业子智能体 · 点击进入智能体广场</p>
              </div>
              <button onClick={() => setPage('agents')} className="flex items-center gap-1 text-xs font-medium text-primary-600 hover:underline">
                查看全部 <ChevronRight size={13} />
              </button>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {team.slice(0, 10).map((a) => (
                <button
                  key={a.id}
                  onClick={() => setPage('agents')}
                  className="group rounded-xl border border-slate-100 bg-slate-50/50 px-2.5 py-3 text-left transition hover:border-primary-200 hover:bg-primary-50/40"
                >
                  <div className="flex items-center justify-between">
                    <AgentAvatar agent={a} size={34} showStatus />
                    <span className={`text-[10px] font-medium ${a.status === 'busy' ? 'text-primary-600' : a.status === 'online' ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {a.status === 'busy' ? '执行中' : a.status === 'online' ? '在线' : '空闲'}
                    </span>
                  </div>
                  <div className="mt-2 truncate text-[12px] font-semibold text-slate-700 group-hover:text-primary-700">{a.short}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-400">
                    <span>今日 {a.todayTasks} 任务</span>
                    <span>·</span>
                    <span>{a.skills.length} Skill</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-slate-800">正在执行的任务</h2>
              <StatusBadge tone="blue" dot pulse>实时</StatusBadge>
            </div>
            <div className="space-y-2.5">
              {runningTasks.slice(0, 3).map((t) => {
                const mem = t.agents.slice(0, 5).map((id) => agents.find((a) => a.id === id)).filter(Boolean);
                return (
                  <button
                    key={t.id}
                    onClick={() => (t.demo ? playTask(t.id) : (setActiveTaskId(t.id), setPage('command')))}
                    className="block w-full rounded-xl border border-slate-100 px-3 py-2.5 text-left transition hover:border-primary-200 hover:bg-primary-50/30"
                  >
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-slate-700">{t.title}</span>
                      <span className="shrink-0 text-[11px] font-bold tabular-nums text-primary-600">{t.progress}%</span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-gradient-to-r from-primary-400 to-primary-600" style={{ width: `${Math.max(4, t.progress)}%` }} />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between">
                      <span className="truncate text-[10.5px] text-slate-400">{t.phase}</span>
                      <div className="flex -space-x-1">
                        {mem.map((a) => a && <AgentAvatar key={a.id} agent={a} size={16} />)}
                      </div>
                    </div>
                  </button>
                );
              })}
              {runningTasks.length === 0 && <div className="py-8 text-center text-xs text-slate-300">当前没有运行中的任务</div>}
            </div>
          </div>
        </div>

        {/* ============ 最近协同任务 ============ */}
        <div className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-slate-800">最近协同任务</h2>
              <p className="mt-0.5 text-xs text-slate-400">多智能体任务的发起、组队与执行记录（演示数据）</p>
            </div>
            <DemoBadge />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-100 text-[11.5px] text-slate-400">
                  <th className="pb-2 pr-3 font-medium">任务名称</th>
                  <th className="pb-2 pr-3 font-medium">创建时间</th>
                  <th className="pb-2 pr-3 font-medium">发起人</th>
                  <th className="pb-2 pr-3 font-medium">主智能体</th>
                  <th className="pb-2 pr-3 font-medium">参与 Agent</th>
                  <th className="pb-2 pr-3 font-medium">状态</th>
                  <th className="pb-2 pr-3 font-medium">耗时</th>
                  <th className="pb-2 pr-3 font-medium">结果</th>
                  <th className="pb-2 font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((t) => {
                  const master = agents.find((a) => a.id === t.master);
                  const mem = t.agents.map((id) => agents.find((a) => a.id === id)).filter(Boolean);
                  return (
                    <tr key={t.id} className="border-b border-slate-50 transition hover:bg-slate-50/60">
                      <td className="py-2.5 pr-3">
                        <span className="font-semibold text-slate-700">{t.title}</span>
                        {t.demo && <span className="ml-1.5 rounded bg-primary-50 px-1 py-px text-[9.5px] font-medium text-primary-600">演示</span>}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-400">{t.createdAt}</td>
                      <td className="py-2.5 pr-3 text-slate-500">{t.creator}</td>
                      <td className="py-2.5 pr-3">
                        {master && (
                          <span className="flex items-center gap-1.5 text-slate-600">
                            <AgentAvatar agent={master} size={20} /> {master.short}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex -space-x-1">
                          {mem.map((a) => a && <AgentAvatar key={a.id} agent={a} size={20} />)}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <RunStatusBadge status={t.status} label={t.status === 'confirm' ? '待确认' : t.status === 'running' ? '执行中' : t.status === 'waiting' ? '等待中' : '已完成'} />
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-slate-500">{t.duration}</td>
                      <td className="py-2.5 pr-3 text-slate-400">{t.result}</td>
                      <td className="py-2.5">
                        <button
                          onClick={() => (t.demo ? playTask(t.id) : (setActiveTaskId(t.id), setPage('command')))}
                          className="flex items-center gap-0.5 text-[12px] font-medium text-primary-600 hover:underline"
                        >
                          查看详情 <ArrowRight size={12} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* ============ 闭环 ============ */}
        <div className="card bg-gradient-to-r from-white via-primary-50/40 to-white px-5 py-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary-600 text-white"><Workflow size={13} /></span>
            <span className="text-[14px] font-bold text-slate-800">平台完整闭环</span>
            <span className="text-[11.5px] text-slate-400">— 每一次任务执行都在沉淀经验</span>
          </div>
          <div className="flex items-center justify-between">
            {LOOP.map((l, i) => {
              const Icon = LOOP_ICONS[i];
              return (
                <div key={l} className="flex flex-1 items-center last:flex-none">
                  <div className="flex flex-col items-center gap-1">
                    <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${i === LOOP.length - 1 ? 'bg-emerald-500 text-white' : 'bg-primary-50 text-primary-600'}`}>
                      <Icon size={16} />
                    </span>
                    <span className={`whitespace-nowrap text-[11px] font-medium ${i === LOOP.length - 1 ? 'text-emerald-600' : 'text-slate-500'}`}>{l}</span>
                  </div>
                  {i < LOOP.length - 1 && (
                    <div className="mx-1 mb-5 h-px flex-1 bg-gradient-to-r from-primary-200 to-primary-100" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="pb-2 text-center text-[11px] text-slate-300">
          北京公安多智能体协同平台 · 方案汇报演示版 · 全部数据为本地模拟，不连接任何真实公安系统
          <button onClick={() => toast('演示环境，功能已模拟', 'info')} className="ml-2 text-primary-400 hover:underline">了解演示边界</button>
        </div>
      </div>
    </div>
  );
}
