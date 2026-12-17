import React from 'react';
import { CheckCircle2, Loader2, Clock, AlertTriangle, CircleDashed, XCircle, type LucideIcon } from 'lucide-react';
import type { Agent } from '../../types';

/* ============ 智能体头像 ============ */
export function AgentAvatar({
  agent,
  size = 36,
  showStatus = false,
  ring = false,
}: {
  agent: Agent;
  size?: number;
  showStatus?: boolean;
  ring?: boolean;
}) {
  const Icon = agent.icon;
  const statusColor =
    agent.status === 'online' || agent.status === 'busy'
      ? 'bg-emerald-500'
      : agent.status === 'idle'
        ? 'bg-amber-400'
        : 'bg-slate-300';
  return (
    <div className="relative inline-flex shrink-0" title={agent.name}>
      <div
        className={`flex items-center justify-center rounded-xl bg-gradient-to-br ${agent.gradient} text-white shadow-sm ${
          ring || agent.isMaster ? 'ring-2 ring-primary-200 ring-offset-2' : ''
        }`}
        style={{ width: size, height: size }}
      >
        <Icon size={Math.round(size * 0.52)} strokeWidth={2.1} />
      </div>
      {showStatus && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-white ${statusColor}`}
          style={{ width: Math.max(9, size * 0.28), height: Math.max(9, size * 0.28) }}
        />
      )}
      {agent.isMaster && (
        <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary-600 text-[9px] font-bold text-white shadow">
          ★
        </span>
      )}
    </div>
  );
}

/* ============ 状态徽章 ============ */
type Tone = 'green' | 'blue' | 'amber' | 'gray' | 'red' | 'violet';

const TONE_CLS: Record<Tone, string> = {
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  blue: 'bg-primary-50 text-primary-700 border-primary-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  gray: 'bg-slate-100 text-slate-500 border-slate-200',
  red: 'bg-red-50 text-red-600 border-red-200',
  violet: 'bg-violet-50 text-violet-700 border-violet-200',
};

export function StatusBadge({
  tone = 'gray',
  children,
  dot = false,
  pulse = false,
  icon: Icon,
  className = '',
}: {
  tone?: Tone;
  children: React.ReactNode;
  dot?: boolean;
  pulse?: boolean;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium leading-4 ${TONE_CLS[tone]} ${className}`}
    >
      {dot && (
        <span
          className={`inline-block h-1.5 w-1.5 rounded-full ${
            tone === 'green'
              ? 'bg-emerald-500'
              : tone === 'blue'
                ? 'bg-primary-500'
                : tone === 'amber'
                  ? 'bg-amber-500'
                  : tone === 'red'
                    ? 'bg-red-500'
                    : tone === 'violet'
                      ? 'bg-violet-500'
                      : 'bg-slate-400'
          } ${pulse ? 'animate-pulse' : ''}`}
        />
      )}
      {Icon && <Icon size={12} />}
      {children}
    </span>
  );
}

/* 执行状态语义映射 */
export const runStatusTone: Record<string, Tone> = {
  running: 'blue',
  confirm: 'amber',
  done: 'green',
  waiting: 'gray',
  error: 'red',
  paused: 'violet',
};

export function RunStatusBadge({ status, label }: { status: string; label: string }) {
  return (
    <StatusBadge tone={runStatusTone[status] ?? 'gray'} dot pulse={status === 'running'}>
      {label}
    </StatusBadge>
  );
}

/* ============ 节点/步骤状态图标 ============ */
export function StepStatusIcon({ status, size = 14 }: { status: 'pending' | 'running' | 'done' | 'error'; size?: number }) {
  if (status === 'done') return <CheckCircle2 size={size} className="text-emerald-500" />;
  if (status === 'running') return <Loader2 size={size} className="animate-spin text-primary-600" />;
  if (status === 'error') return <XCircle size={size} className="text-red-500" />;
  return <Clock size={size} className="text-slate-300" />;
}

/* ============ 通用面板标题 ============ */
export function PanelHeader({
  icon: Icon,
  title,
  desc,
  right,
}: {
  icon?: LucideIcon;
  title: string;
  desc?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-end justify-between">
      <div>
        <div className="flex items-center gap-2">
          {Icon && (
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-50 text-primary-600">
              <Icon size={15} />
            </span>
          )}
          <h2 className="text-[15px] font-semibold text-slate-800">{title}</h2>
        </div>
        {desc && <p className="mt-1 text-xs text-slate-500">{desc}</p>}
      </div>
      {right}
    </div>
  );
}

/* ============ 演示数据角标 ============ */
export function DemoBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border border-dashed border-slate-300 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 ${className}`}
    >
      <CircleDashed size={10} />
      演示数据
    </span>
  );
}

/* ============ 提醒条 ============ */
export function NoticeBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs leading-5 text-amber-700">
      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

/* ============ 统计数值卡 ============ */
export function StatTile({
  icon: Icon,
  label,
  value,
  sub,
  tone = 'blue',
}: {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  sub?: string;
  tone?: 'blue' | 'green' | 'amber' | 'violet' | 'cyan' | 'rose';
}) {
  const toneCls: Record<string, string> = {
    blue: 'bg-primary-50 text-primary-600',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    violet: 'bg-violet-50 text-violet-600',
    cyan: 'bg-cyan-50 text-cyan-600',
    rose: 'bg-rose-50 text-rose-600',
  };
  return (
    <div className="card card-hover flex items-center gap-3 px-4 py-3">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneCls[tone]}`}>
        <Icon size={19} />
      </span>
      <div className="min-w-0">
        <div className="truncate text-xs text-slate-500">{label}</div>
        <div className="text-lg font-bold tabular-nums leading-6 text-slate-800">{value}</div>
        {sub && <div className="text-[11px] text-slate-400">{sub}</div>}
      </div>
    </div>
  );
}

/* ============ 数字滚动（墙钟驱动，后台/节流环境也能收敛到终值） ============ */
export function useCountUp(target: number, duration = 900): number {
  const [val, setVal] = React.useState(0);
  React.useEffect(() => {
    const start = performance.now();
    let timer = 0;
    const tick = () => {
      const p = Math.min(1, (performance.now() - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(target * eased));
      if (p < 1) timer = window.setTimeout(tick, 60);
    };
    timer = window.setTimeout(tick, 60);
    return () => window.clearTimeout(timer);
  }, [target, duration]);
  return val;
}

/* ============ Mini 迷你趋势线（SVG） ============ */
export function Sparkline({ data, color = '#1D52CE', width = 96, height = 28 }: { data: number[]; color?: string; width?: number; height?: number }) {
  const max = Math.max(...data);
  const min = Math.min(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * width},${height - 3 - ((v - min) / span) * (height - 6)}`);
  return (
    <svg width={width} height={height} className="overflow-visible">
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1].split(',')[0]} cy={pts[pts.length - 1].split(',')[1]} r="2.4" fill={color} />
    </svg>
  );
}
