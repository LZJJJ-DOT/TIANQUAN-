import React, { useMemo } from 'react';
import {
  Workflow, Database, FileText, CheckCircle2, Loader2, Clock, ScrollText,
  AlertTriangle, FileSearch, Bot, BarChart3, Sparkles, Zap, Eye, Download, UserCheck,
  ShieldCheck, Table2, Terminal, CircleCheck,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar,
} from 'recharts';
import type { CardSpec, Skill } from '../../types';
import { useApp } from '../../store/AppContext';
import { usePlayback, useCardSteps } from './PlaybackContext';
import { StatusBadge, StepStatusIcon, AgentAvatar } from '../common';
import { SKILLS } from '../../data/skills';

/* ==================== Skill 调用卡片 ==================== */
function SkillCallCard({ spec }: { spec: Extract<CardSpec, { kind: 'skill' }> }) {
  const { getAgent } = useApp();
  const { emit } = usePlayback();
  const agent = getAgent(spec.agentId);
  const total = spec.pipeline.length;
  const { step, done, pct } = useCardSteps(total, spec.stepMs ?? 620);
  const skill: Skill | undefined = SKILLS.find((s) => s.id === spec.skillId);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {/* 头 */}
      <div className="flex items-center gap-2 border-b border-slate-100 bg-gradient-to-r from-primary-50/80 to-white px-3 py-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-100 text-primary-600">
          <Workflow size={15} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold text-slate-800">{spec.title}</span>
            <span className="rounded bg-primary-50 px-1.5 py-px text-[10px] font-medium text-primary-600">Skill 调用</span>
          </div>
          {agent && <div className="text-[11px] text-slate-400">执行者：{agent.name}</div>}
        </div>
        {done ? <StatusBadge tone="green">已完成</StatusBadge> : <StatusBadge tone="blue" dot pulse>执行中 {pct}%</StatusBadge>}
      </div>

      <div className="px-3.5 py-3">
        {/* 输入 */}
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-400">输入</span>
          {spec.inputs.map((i) => (
            <span key={i} className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-600">
              {i}
            </span>
          ))}
        </div>

        {/* 执行管线 */}
        <Pipeline steps={spec.pipeline} step={step} done={done} />

        {/* 结果 */}
        {done && (
          <div className="mt-3 animate-fade-in rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700">
              <CheckCircle2 size={14} /> 执行结果
            </div>
            {spec.resultStats ? (
              <div className="grid grid-cols-3 gap-x-3 gap-y-1.5">
                {spec.resultStats.map((s) => (
                  <div key={s.label} className="rounded-md bg-white/80 px-2 py-1.5">
                    <div className="text-[15px] font-bold tabular-nums leading-5 text-emerald-700">{s.value}</div>
                    <div className="text-[10px] text-slate-500">{s.label}</div>
                  </div>
                ))}
              </div>
            ) : spec.resultNote ? (
              <p className="text-[12px] leading-5 text-emerald-800">{spec.resultNote}</p>
            ) : null}
            {spec.resultButton && (
              <button
                onClick={() => emit('viewDetail')}
                className="mt-2 inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50"
              >
                <Eye size={12} /> {spec.resultButton}
              </button>
            )}
          </div>
        )}

        {/* 底部 */}
        <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400">
          <div className="flex items-center gap-1">
            <Zap size={10} />
            {skill && skill.toolIds.length > 0
              ? `调用工具：${skill.toolIds.length} 个`
              : '内部执行'}
          </div>
          {done && <span>耗时 {(total * 0.9).toFixed(0)} 秒（模拟）</span>}
        </div>
      </div>
    </div>
  );
}

/* ==================== 管线（垂直步骤） ==================== */
function Pipeline({ steps, step, done }: { steps: string[]; step: number; done: boolean }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2">
      {steps.map((s, i) => {
        const st = done || i < step ? 'done' : i === step ? 'running' : 'pending';
        return (
          <div key={s} className="flex items-center gap-2.5">
            <div className="flex flex-col items-center self-stretch">
              <StepStatusIcon status={st as 'pending' | 'running' | 'done'} size={15} />
              {i < steps.length - 1 && (
                <div className={`w-px flex-1 ${i < step || done ? 'bg-emerald-300' : 'bg-slate-200'}`} style={{ minHeight: 10, margin: '2px 0' }} />
              )}
            </div>
            <span className={`py-0.5 text-[12px] ${st === 'done' ? 'text-slate-600' : st === 'running' ? 'font-medium text-primary-700' : 'text-slate-400'}`}>
              {s}
              {st === 'done' && <span className="ml-1.5 text-[10px] text-emerald-500">{'('}{(0.6 + i * 0.7).toFixed(1)}s{')'}</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ==================== 数据查询卡片 ==================== */
function DataQueryCard({ spec }: { spec: Extract<CardSpec, { kind: 'dataQuery' }> }) {
  const { step, done } = useCardSteps(3, spec.stepMs ?? 650);
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center gap-2 border-b border-slate-100 bg-gradient-to-r from-emerald-50/80 to-white px-3 py-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
          <Database size={15} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold text-slate-800">{spec.title}</span>
            <span className="rounded bg-emerald-50 px-1.5 py-px text-[10px] font-medium text-emerald-600">Data Query</span>
          </div>
          <div className="text-[11px] text-slate-400">经 FDE 统一数据空间执行</div>
        </div>
        {done ? <StatusBadge tone="green">已完成</StatusBadge> : <StatusBadge tone="blue" dot pulse>查询中</StatusBadge>}
      </div>

      <div className="px-3.5 py-3">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-400">访问数据源</span>
          {spec.databases.map((d) => (
            <span key={d} className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700">
              <Database size={10} /> {d}
            </span>
          ))}
        </div>

        {spec.sql && (
          <div className="mb-2 overflow-hidden rounded-lg border border-slate-700 bg-slate-800">
            <div className="flex items-center gap-1.5 border-b border-slate-700 px-2.5 py-1 text-[10px] text-slate-400">
              <Terminal size={10} /> SQL（自然语言转查询 Skill 生成）
            </div>
            <pre className="scrollbar-thin overflow-x-auto px-3 py-2 font-mono text-[11px] leading-5 text-emerald-300">{spec.sql}</pre>
          </div>
        )}

        {!done && (
          <div className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-[12px] text-slate-500">
            <Loader2 size={14} className="animate-spin text-primary-600" />
            {step === 0 ? '正在解析查询语义…' : step === 1 ? '正在跨库执行查询…' : '正在汇总结果…'}
          </div>
        )}

        {done && (
          <div className="animate-fade-in">
            {spec.resultNote && (
              <div className="mb-2 flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-[12px] font-medium text-emerald-700">
                <CircleCheck size={14} /> {spec.resultNote}
              </div>
            )}
            {spec.table && (
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500">
                      {spec.table.headers.map((h) => (
                        <th key={h} className="whitespace-nowrap px-2.5 py-1.5 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {spec.table.rows.map((r, i) => (
                      <tr key={i} className="border-t border-slate-100 text-slate-600 odd:bg-white even:bg-slate-50/40">
                        {r.map((c, j) => (
                          <td key={j} className="whitespace-nowrap px-2.5 py-1.5 font-mono text-[10.5px]">{c}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="border-t border-slate-100 bg-slate-50/50 px-2.5 py-1 text-[10px] text-slate-400">
                  <Table2 size={10} className="mr-1 inline" />共 {spec.table.rows.length} 条结果 · 演示数据
                </div>
              </div>
            )}
            {spec.relation && (
              <div className="rounded-lg border border-violet-200 bg-violet-50/50 px-3 py-2.5">
                <div className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-violet-700">
                  <Sparkles size={13} /> {spec.relation.center}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {spec.relation.items.map((it) => (
                    <div key={it.name} className="flex items-center gap-1.5 rounded-lg border border-violet-200 bg-white px-2 py-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
                      <span className="text-[11px] font-medium text-slate-700">{it.name}</span>
                      <span className="rounded bg-violet-50 px-1 text-[10px] text-violet-600">{it.rel}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ==================== 视频时间线卡片 ==================== */
function TimelineCard({ spec }: { spec: Extract<CardSpec, { kind: 'timeline' }> }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center gap-2 border-b border-slate-100 bg-gradient-to-r from-cyan-50/80 to-white px-3 py-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-100 text-cyan-600">
          <ScrollText size={15} />
        </span>
        <span className="flex-1 text-[13px] font-semibold text-slate-800">{spec.title}</span>
        <StatusBadge tone="green">已生成</StatusBadge>
      </div>
      <div className="px-4 py-3">
        {spec.events.map((e) => (
          <div key={e.time} className="flex gap-3">
            <div className="flex flex-col items-center self-stretch">
              <span className={`mt-1 h-2 w-2 rounded-full ${e.highlight ? 'bg-amber-400 ring-2 ring-amber-100' : 'bg-primary-400'}`} />
              <div className="w-px flex-1 bg-slate-200" style={{ minHeight: 14 }} />
            </div>
            <div className="pb-2.5">
              <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">{e.time}</span>
              <span className={`text-[12px] ${e.highlight ? 'font-medium text-amber-700' : 'text-slate-700'}`}>{e.label}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== 法规引用卡片 ==================== */
function CitationCard({ spec }: { spec: Extract<CardSpec, { kind: 'citation' }> }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center gap-2 border-b border-slate-100 bg-gradient-to-r from-amber-50/80 to-white px-3 py-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
          <ScrollText size={15} />
        </span>
        <span className="flex-1 text-[13px] font-semibold text-slate-800">{spec.title}</span>
        <StatusBadge tone="green">{spec.items.length} 条</StatusBadge>
      </div>
      <div className="divide-y divide-slate-50 px-3.5 py-1">
        {spec.items.map((it, i) => (
          <div key={i} className="flex items-start gap-2.5 py-2">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-50 text-[11px] font-bold text-amber-600">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-medium leading-5 text-slate-700">{it.name}</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] text-slate-400">
                <span>适用：{it.scope}</span>
                <span>出处：{it.source}</span>
                <span>{it.date}</span>
              </div>
            </div>
            <span className="mt-0.5 shrink-0 rounded border border-amber-200 bg-amber-50 px-1 text-[9.5px] font-medium text-amber-600">已引用</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== 任务拆解卡片 ==================== */
function DecomposeCard({ spec }: { spec: Extract<CardSpec, { kind: 'decompose' }> }) {
  const { decomposeStep } = usePlayback();
  return (
    <div className="overflow-hidden rounded-xl border border-primary-200 bg-gradient-to-b from-primary-50/50 to-white">
      <div className="flex items-center gap-2 border-b border-primary-100 px-3 py-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-600 text-white">
          <Workflow size={15} />
        </span>
        <span className="flex-1 text-[13px] font-semibold text-primary-800">{spec.title}</span>
        <StatusBadge tone="green">拆解完成</StatusBadge>
      </div>
      <div className="px-4 py-2.5">
        {spec.steps.map((s, i) => {
          const st = decomposeStep < 0 ? 'pending' : i < decomposeStep ? 'done' : i === decomposeStep ? 'running' : 'pending';
          return (
            <div key={s} className="flex items-center gap-2.5 py-1">
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                  st === 'done'
                    ? 'bg-emerald-100 text-emerald-600'
                    : st === 'running'
                      ? 'bg-primary-600 text-white animate-pulse-ring'
                      : 'bg-slate-100 text-slate-400'
                }`}
              >
                {st === 'done' ? '✓' : st === 'running' ? <Loader2 size={11} className="animate-spin" /> : i + 1}
              </span>
              <span className={`text-[12.5px] ${st === 'done' ? 'text-slate-500 line-through decoration-slate-300' : st === 'running' ? 'font-semibold text-primary-700' : 'text-slate-600'}`}>
                {s}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== 报告生成卡片 ==================== */
function ReportGenCard({ spec }: { spec: Extract<CardSpec, { kind: 'reportGen' }> }) {
  const { emit } = usePlayback();
  const total = spec.sections.length;
  const { step, done } = useCardSteps(total, spec.stepMs ?? 480);
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center gap-2 border-b border-slate-100 bg-gradient-to-r from-rose-50/80 to-white px-3 py-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
          <FileText size={15} />
        </span>
        <span className="flex-1 text-[13px] font-semibold text-slate-800">{spec.title}</span>
        {done ? <StatusBadge tone="green">初稿已生成</StatusBadge> : <StatusBadge tone="blue" dot pulse>撰写中</StatusBadge>}
      </div>
      <div className="px-3.5 py-3">
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-400">汇总输入</span>
          {spec.inputs.map((i) => (
            <span key={i} className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-600">{i}</span>
          ))}
        </div>
        <div className="rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2">
          {spec.sections.map((s, i) => {
            const st = done || i < step ? 'done' : i === step ? 'running' : 'pending';
            return (
              <div key={s} className="flex items-center gap-2 py-0.5">
                <StepStatusIcon status={st as 'pending' | 'running' | 'done'} size={13} />
                <span className={`text-[12px] ${st === 'done' ? 'text-slate-600' : st === 'running' ? 'font-medium text-primary-700' : 'text-slate-400'}`}>
                  生成「{s}」
                </span>
              </div>
            );
          })}
        </div>
        {done && (
          <button
            onClick={() => emit('viewReport')}
            className="mt-2.5 inline-flex items-center gap-1 rounded-md bg-primary-600 px-3 py-1.5 text-[11.5px] font-medium text-white hover:bg-primary-700"
          >
            <FileSearch size={12} /> 查看报告初稿
          </button>
        )}
      </div>
    </div>
  );
}

/* ==================== 最终结果卡片 ==================== */
function FinalCard({ spec }: { spec: Extract<CardSpec, { kind: 'final' }> }) {
  const { emit, confirmed } = usePlayback();
  const stats: { label: string; value: string; icon: React.ReactNode }[] = [
    { label: '任务耗时', value: spec.duration, icon: <Clock size={12} /> },
    { label: '参与 Agent', value: String(spec.agentCount), icon: <Bot size={12} /> },
    { label: '调用 Skill', value: String(spec.skillCount), icon: <Workflow size={12} /> },
    { label: '访问数据源', value: String(spec.dataSourceCount), icon: <Database size={12} /> },
    { label: '处理文档', value: String(spec.docCount), icon: <FileText size={12} /> },
    { label: '处理视频', value: String(spec.videoCount), icon: <ScrollText size={12} /> },
  ];
  return (
    <div className="overflow-hidden rounded-xl bg-gradient-to-b from-primary-600 to-primary-700 p-[1.5px] shadow-md">
      <div className="rounded-[10px] bg-white">
        <div className="flex items-center gap-2.5 border-b border-primary-100 bg-gradient-to-r from-primary-50 to-white px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <ShieldCheck size={19} />
          </span>
          <div className="flex-1">
            <div className="text-[15px] font-bold text-slate-800">任务完成</div>
            <div className="text-[11px] text-slate-400">全部子任务执行完毕，结果已通过一致性核验（演示）</div>
          </div>
          <StatusBadge tone="green" dot>成功</StatusBadge>
        </div>
        <div className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col items-center gap-0.5 px-2 py-2.5">
              <div className="flex items-center gap-1 text-[15px] font-bold tabular-nums text-primary-700">
                {s.icon}
                {s.value}
              </div>
              <div className="text-[10.5px] text-slate-400">{s.label}</div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <button onClick={() => emit('viewReport')} className="inline-flex items-center gap-1 rounded-lg bg-primary-600 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-primary-700">
            <FileText size={13} /> 查看完整报告
          </button>
          <button onClick={() => emit('viewChain')} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-600 hover:bg-slate-50">
            <Workflow size={13} /> 查看任务执行链
          </button>
          <button onClick={() => emit('exportReport')} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-600 hover:bg-slate-50">
            <Download size={13} /> 导出报告
          </button>
          <button
            onClick={() => !confirmed && emit('confirm')}
            disabled={confirmed}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[12px] font-medium ${
              confirmed ? 'cursor-default border border-emerald-200 bg-emerald-50 text-emerald-600' : 'bg-amber-500 text-white hover:bg-amber-600'
            }`}
          >
            <UserCheck size={13} /> {confirmed ? '已人工确认' : '人工确认'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== 人工确认卡片 ==================== */
function ConfirmCard({ spec }: { spec: Extract<CardSpec, { kind: 'confirm' }> }) {
  const { emit, confirmed } = usePlayback();
  const isPublish = (spec as { action?: string }).action === 'publish';
  return (
    <div className={`overflow-hidden rounded-xl border ${confirmed ? 'border-emerald-200 bg-emerald-50/40' : 'border-amber-300 bg-amber-50/70 animate-msg-in'}`}>
      <div className="flex items-start gap-3 px-4 py-3.5">
        <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${confirmed ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
          {confirmed ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className={`text-[13.5px] font-bold ${confirmed ? 'text-emerald-700' : 'text-amber-700'}`}>
              {confirmed ? '人工确认通过' : '需要人工确认'}
            </span>
            {confirmed && <StatusBadge tone="green">任务已继续</StatusBadge>}
          </div>
          <p className="mt-1 text-[12.5px] leading-5 text-slate-600">{spec.text}</p>
          {spec.note && <p className="mt-1 text-[11px] text-slate-400">{spec.note}</p>}
          {!confirmed && (
            <div className="mt-2.5 flex gap-2">
              <button
                onClick={() => emit(isPublish ? 'publish' : 'confirm')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[12px] font-medium text-white ${isPublish ? 'bg-violet-600 hover:bg-violet-700' : 'bg-amber-500 hover:bg-amber-600'}`}
              >
                {isPublish ? <Sparkles size={13} /> : <UserCheck size={13} />}
                {isPublish ? '发布到智能体广场' : '确认通过，任务继续'}
              </button>
              <button
                onClick={() => emit('reject')}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-500 hover:bg-slate-50"
              >
                驳回并说明原因
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ==================== 图表卡片 ==================== */
function ChartCard({ spec }: { spec: Extract<CardSpec, { kind: 'chart' }> }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center gap-2 border-b border-slate-100 bg-gradient-to-r from-emerald-50/70 to-white px-3 py-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
          <BarChart3 size={15} />
        </span>
        <span className="flex-1 text-[13px] font-semibold text-slate-800">{spec.title}</span>
        <StatusBadge tone="green">图表生成 Skill</StatusBadge>
      </div>
      <div className="px-2 py-3">
        <div style={{ width: '100%', height: 220 }}>
          <ResponsiveContainer>
            {spec.chartType === 'line' ? (
              <LineChart data={spec.data} margin={{ top: 6, right: 16, bottom: 0, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey={spec.xKey} tick={{ fontSize: 10, fill: '#94A3B8' }} interval={Math.floor(spec.data.length / 8)} />
                <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E2E8F0' }} />
                <Line type="monotone" dataKey={spec.yName} stroke="#1D52CE" strokeWidth={2.2} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            ) : (
              <BarChart data={spec.data} margin={{ top: 6, right: 16, bottom: 0, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey={spec.xKey} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E2E8F0' }} />
                <Bar dataKey={spec.yName} fill="#1D52CE" radius={[4, 4, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
        {spec.note && <p className="px-2 pb-1 text-[11.5px] leading-5 text-slate-500">{spec.note}</p>}
        {spec.source && (
          <div className="border-t border-slate-100 px-2 pt-1.5 text-[10px] text-slate-400">数据来源：{spec.source} · 生成时间 2026-09-18 09:36 · 演示数据</div>
        )}
      </div>
    </div>
  );
}

/* ==================== 代码卡片 ==================== */
const KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'import', 'from', 'export', 'default', 'interface',
  'type', 'new', 'if', 'else', 'for', 'of', 'in', 'class', 'extends', 'async', 'await', 'try',
  'catch', 'throw', 'true', 'false', 'null', 'undefined', 'SELECT', 'FROM', 'WHERE', 'GROUP',
  'ORDER', 'BY', 'AS', 'JOIN', 'LEFT', 'INNER', 'ON', 'AND', 'OR', 'LIMIT', 'COUNT', 'DESC',
]);

function CodeCard({ spec }: { spec: Extract<CardSpec, { kind: 'code' }> }) {
  const nodes = useMemo(() => highlightCode(spec.code), [spec.code]);
  return (
    <div className="overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-700 px-3 py-1.5">
        <span className="h-2 w-2 rounded-full bg-red-400" />
        <span className="h-2 w-2 rounded-full bg-amber-400" />
        <span className="h-2 w-2 rounded-full bg-emerald-400" />
        <span className="ml-2 font-mono text-[11px] text-slate-400">{spec.filename}</span>
        <span className="ml-auto rounded bg-slate-700 px-1.5 py-px text-[9.5px] font-medium text-slate-300">{spec.language}</span>
      </div>
      <pre className="scrollbar-thin max-h-72 overflow-auto px-4 py-3 font-mono text-[11.5px] leading-[1.65]">
        {nodes.map((n, i) => (
          <React.Fragment key={i}>{n}</React.Fragment>
        ))}
      </pre>
    </div>
  );
}

export function highlightCode(code: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let key = 0;
  const lines = code.split('\n');
  lines.forEach((line, li) => {
    if (li > 0) out.push('\n');
    const re = /(\/\/[^\n]*|#[^\n]*|'[^'\n]*'|"[^"\n]*"|`[^`\n]*`|\b[A-Za-z_$][\w$]*\b|\b\d+(?:\.\d+)?\b)/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line)) !== null) {
      if (m.index > last) out.push(<span key={key++} className="text-slate-300">{line.slice(last, m.index)}</span>);
      const tk = m[0];
      let cls = 'text-slate-300';
      if (tk.startsWith('//') || tk.startsWith('#')) cls = 'text-slate-500 italic';
      else if (/^['"`]/.test(tk)) cls = 'text-emerald-300';
      else if (KEYWORDS.has(tk)) cls = 'text-violet-300';
      else if (/^\d/.test(tk)) cls = 'text-amber-300';
      else cls = 'text-sky-200';
      out.push(<span key={key++} className={cls}>{tk}</span>);
      last = m.index + tk.length;
    }
    if (last < line.length) out.push(<span key={key++} className="text-slate-300">{line.slice(last)}</span>);
  });
  return out;
}

/* ==================== 智能体定义卡片 ==================== */
function AgentDefCard({ spec }: { spec: Extract<CardSpec, { kind: 'agentDef' }> }) {
  return (
    <div className="overflow-hidden rounded-xl bg-gradient-to-br from-violet-500 to-violet-600 p-[1.5px]">
      <div className="rounded-[10px] bg-white">
        <div className="flex items-center gap-2.5 border-b border-violet-100 bg-gradient-to-r from-violet-50 to-white px-3.5 py-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
            <Bot size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-bold text-slate-800">{spec.name}</div>
            <div className="truncate text-[11px] text-slate-400">{spec.desc}</div>
          </div>
          <StatusBadge tone="violet">Agent 定义</StatusBadge>
        </div>
        <div className="divide-y divide-slate-50 px-3.5 py-1">
          {spec.items.map((it) => (
            <div key={it.label} className="flex items-start gap-3 py-2">
              <span className="mt-px w-20 shrink-0 text-[11px] font-semibold text-violet-500">{it.label}</span>
              <span className="min-w-0 flex-1 font-mono text-[11px] leading-5 text-slate-600">{it.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ==================== 统计网格卡片 ==================== */
function StatGridCard({ spec }: { spec: Extract<CardSpec, { kind: 'statGrid' }> }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
      <div className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-slate-700">
        <BarChart3 size={13} className="text-primary-500" /> {spec.title}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {spec.stats.map((s) => (
          <div key={s.label} className="rounded-lg bg-slate-50 px-2 py-2 text-center">
            <div className="text-[15px] font-bold tabular-nums text-primary-700">{s.value}</div>
            <div className="mt-0.5 text-[10px] text-slate-400">{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== 渲染入口 ==================== */
export function CardRenderer({ spec }: { spec: CardSpec }) {
  switch (spec.kind) {
    case 'skill': return <SkillCallCard spec={spec} />;
    case 'dataQuery': return <DataQueryCard spec={spec} />;
    case 'timeline': return <TimelineCard spec={spec} />;
    case 'citation': return <CitationCard spec={spec} />;
    case 'decompose': return <DecomposeCard spec={spec} />;
    case 'reportGen': return <ReportGenCard spec={spec} />;
    case 'final': return <FinalCard spec={spec} />;
    case 'confirm': return <ConfirmCard spec={spec} />;
    case 'chart': return <ChartCard spec={spec} />;
    case 'code': return <CodeCard spec={spec} />;
    case 'agentDef': return <AgentDefCard spec={spec} />;
    case 'statGrid': return <StatGridCard spec={spec} />;
    default: return null;
  }
}

/* 供 Agent 消息头部使用的头像 */
export { AgentAvatar };
