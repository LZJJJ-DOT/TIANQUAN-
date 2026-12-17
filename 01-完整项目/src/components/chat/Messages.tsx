import { UserPlus, UserMinus, Info, CheckCircle2, AlertTriangle, ShieldCheck, Mic } from 'lucide-react';
import type { ScriptMsg } from '../../types';
import { useApp } from '../../store/AppContext';
import { AgentAvatar } from '../common';
import { CardRenderer } from './Cards';

export function MessageItem({ msg, time, mic }: { msg: ScriptMsg; time: string; mic?: boolean }) {
  const { getAgent } = useApp();

  if (msg.from === 'user') {
    return (
      <div className="animate-msg-in flex justify-end pr-1">
        <div className="max-w-[76%]">
          <div className="mb-1 flex items-center justify-end gap-1.5 text-[10.5px] text-slate-400">
            {mic && <Mic size={11} className="text-primary-500" />}
            <span>张警官</span>
            <span>{time}</span>
          </div>
          <div className="rounded-xl rounded-tr-sm bg-gradient-to-br from-primary-600 to-primary-500 px-3.5 py-2.5 text-[13px] leading-6 text-white shadow-sm">
            {msg.text}
          </div>
        </div>
        <div className="ml-2.5 mt-5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-600 text-[10px] font-bold text-white">
          张
        </div>
      </div>
    );
  }

  if (msg.from === 'system') {
    const Icon =
      msg.systemIcon === 'join' ? UserPlus : msg.systemIcon === 'leave' ? UserMinus : msg.systemIcon === 'warn' ? AlertTriangle : msg.systemIcon === 'done' ? CheckCircle2 : Info;
    return (
      <div className="animate-fade-in flex justify-center py-0.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] text-slate-500">
          <Icon size={11} className="text-slate-400" />
          {msg.text}
        </span>
      </div>
    );
  }

  const agent = msg.agentId ? getAgent(msg.agentId) : undefined;
  if (!agent) return null;
  return (
    <div className="animate-msg-in flex gap-2.5 pr-6">
      <div className="mt-5 shrink-0">
        <AgentAvatar agent={agent} size={32} showStatus />
      </div>
      <div className="min-w-0 max-w-[88%] flex-1">
        <div className="mb-1 flex items-center gap-1.5">
          <span className={`text-[12px] font-semibold ${agent.isMaster ? 'text-primary-700' : 'text-slate-700'}`}>{agent.name}</span>
          {agent.isMaster && (
            <span className="inline-flex items-center gap-0.5 rounded bg-primary-50 px-1.5 py-px text-[10px] font-medium text-primary-600">
              <ShieldCheck size={9} /> 主智能体
            </span>
          )}
          <span className="text-[10.5px] text-slate-400">{time}</span>
        </div>
        {msg.text && (
          <div
            className={`mb-0.5 rounded-xl rounded-tl-sm border px-3.5 py-2.5 text-[13px] leading-6 ${
              agent.isMaster ? 'border-primary-100 bg-primary-50/40 text-slate-700' : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            {msg.text}
          </div>
        )}
        {msg.cards?.map((c, i) => (
          <div key={i} className={msg.text ? 'mt-2' : ''}>
            <CardRenderer spec={c} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function TypingIndicator({ agentId }: { agentId: string }) {
  const { getAgent } = useApp();
  const agent = getAgent(agentId);
  if (!agent) return null;
  return (
    <div className="flex gap-2.5 pr-6">
      <div className="mt-0.5 shrink-0">
        <AgentAvatar agent={agent} size={32} showStatus />
      </div>
      <div>
        <div className="mb-1 text-[12px] font-semibold text-slate-600">{agent.name}</div>
        <div className="inline-flex items-center gap-2 rounded-xl rounded-tl-sm border border-slate-200 bg-white px-3.5 py-2.5">
          <span className="flex gap-1">
            <span className="h-1.5 w-1.5 animate-typing-dot rounded-full bg-primary-400" />
            <span className="h-1.5 w-1.5 animate-typing-dot rounded-full bg-primary-400" style={{ animationDelay: '0.15s' }} />
            <span className="h-1.5 w-1.5 animate-typing-dot rounded-full bg-primary-400" style={{ animationDelay: '0.3s' }} />
          </span>
          <span className="text-[11px] text-slate-400">正在执行，思考与调用工具中…</span>
        </div>
      </div>
    </div>
  );
}
