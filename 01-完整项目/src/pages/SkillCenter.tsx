import { useMemo, useState } from 'react';
import { Search, Workflow, ArrowRight, Wrench, Bot, X, ChevronDown, Zap, CheckCircle2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { SKILL_CATEGORY_LABEL, type Agent, type Skill, type SkillCategory } from '../types';
import { SKILLS } from '../data/skills';
import { TOOLS } from '../data/tools';
import { AgentAvatar, StatusBadge, DemoBadge } from '../components/common';

const CATS: { key: SkillCategory | 'all'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'data', label: '数据 Skill' },
  { key: 'document', label: '文档 Skill' },
  { key: 'video', label: '视频 Skill' },
  { key: 'knowledge', label: '知识 Skill' },
  { key: 'dev', label: '研发 Skill' },
  { key: 'report', label: '报告 Skill' },
  { key: 'collab', label: '协同 Skill' },
];

export default function SkillCenter() {
  const { agents } = useApp();
  const [cat, setCat] = useState<SkillCategory | 'all'>('all');
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState<Skill | null>(null);

  const list = useMemo(
    () => SKILLS.filter((s) => (cat === 'all' || s.category === cat) && (!q || s.name.includes(q) || s.intro.includes(q))),
    [cat, q],
  );

  const boundAgentsOf = (s: Skill) => agents.filter((a) => a.published && a.skills.some((r) => r.skillId === s.id));

  return (
    <div className="scrollbar-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-[1440px] space-y-4 p-5">
        {/* 概念条 */}
        <div className="card flex items-center gap-4 overflow-hidden bg-gradient-to-r from-white via-primary-50/40 to-white px-5 py-3.5">
          {[
            ['Agent', '谁来干', Bot, 'text-primary-600 bg-primary-50'],
            ['Skill', '它会怎么干', Workflow, 'text-violet-600 bg-violet-50'],
            ['工具', '它调用什么能力', Wrench, 'text-emerald-600 bg-emerald-50'],
          ].map(([k, v, Ic, cls], i) => {
            const Icon = Ic as typeof Bot;
            return (
              <div key={k as string} className="flex items-center gap-3">
                {i > 0 && <ArrowRight size={16} className="text-slate-300" />}
                <div className={`flex items-center gap-2.5 rounded-xl px-4 py-2 ${cls as string}`}>
                  <Icon size={18} />
                  <div>
                    <div className="text-[13.5px] font-bold leading-4">{k as string}</div>
                    <div className="text-[11px] opacity-70">{v as string}</div>
                  </div>
                </div>
              </div>
            );
          })}
          <div className="ml-auto flex items-center gap-2 text-[11.5px] text-slate-400">
            共 {SKILLS.length} 个 Skill · 今日调用 853 次
            <DemoBadge />
          </div>
        </div>

        {/* 筛选 */}
        <div className="card flex items-center gap-3 px-4 py-3">
          <div className="relative w-72">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索 Skill…" className="inp py-1.5 pl-8 text-xs" />
          </div>
          <div className="flex flex-wrap gap-1">
            {CATS.map((c) => (
              <button
                key={c.key}
                onClick={() => setCat(c.key)}
                className={`rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition ${
                  cat === c.key ? 'bg-primary-600 text-white shadow-sm' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <span className="ml-auto text-[12px] text-slate-400">{list.length} 个结果</span>
        </div>

        {/* Skill 网格 */}
        <div className="grid grid-cols-3 gap-3 xl:grid-cols-4">
          {list.map((s) => {
            const bound = boundAgentsOf(s);
            return (
              <button key={s.id} onClick={() => setDetail(s)} className="card card-hover p-4 text-left">
                <div className="flex items-start justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                    <Workflow size={17} />
                  </span>
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge tone="violet">{SKILL_CATEGORY_LABEL[s.category]}</StatusBadge>
                    <span className="text-[10px] text-slate-400">v{s.version.replace('v', '')} · {s.updatedAt}</span>
                  </div>
                </div>
                <div className="mt-2.5 text-[14px] font-bold text-slate-800">{s.name}</div>
                <p className="mt-1 line-clamp-2 min-h-[32px] text-[11.5px] leading-4 text-slate-500">{s.intro}</p>
                <div className="mt-2 space-y-1 text-[11px] text-slate-400">
                  <div className="flex gap-1.5">
                    <span className="shrink-0 font-medium text-slate-500">输入</span>
                    <span className="truncate">{s.input}</span>
                  </div>
                  <div className="flex gap-1.5">
                    <span className="shrink-0 font-medium text-slate-500">输出</span>
                    <span className="truncate">{s.output}</span>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-slate-50 pt-2.5">
                  <div className="flex -space-x-1">
                    {bound.slice(0, 4).map((a) => <AgentAvatar key={a.id} agent={a} size={20} />)}
                    {bound.length > 4 && <span className="flex h-5 w-5 items-center justify-center rounded-lg bg-slate-100 text-[9px] font-bold text-slate-400 ring-1 ring-white">+{bound.length - 4}</span>}
                  </div>
                  <div className="text-[10.5px] text-slate-400">
                    调用 <b className="tabular-nums text-slate-600">{s.calls.toLocaleString()}</b> · <b className="text-emerald-600">{s.successRate}%</b>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {detail && <SkillDetail skill={detail} boundAgents={boundAgentsOf(detail)} onClose={() => setDetail(null)} />}
    </div>
  );
}

function SkillDetail({ skill, boundAgents, onClose }: { skill: Skill; boundAgents: Agent[]; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-6" onClick={onClose}>
      <div className="max-h-[86vh] w-[640px] overflow-y-auto scrollbar-thin rounded-2xl bg-white p-6 shadow-pop animate-msg-in" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
              <Workflow size={22} />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[17px] font-bold text-slate-800">{skill.name}</span>
                <StatusBadge tone="violet">{SKILL_CATEGORY_LABEL[skill.category]}</StatusBadge>
                <StatusBadge tone="gray">v{skill.version.replace('v', '')}</StatusBadge>
              </div>
              <div className="mt-0.5 text-[11.5px] text-slate-400">更新于 {skill.updatedAt} · 调用 {skill.calls.toLocaleString()} 次 · 成功率 {skill.successRate}%</div>
            </div>
          </div>
          <button onClick={onClose} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>

        <p className="mb-4 rounded-xl bg-slate-50 px-4 py-3 text-[12.5px] leading-6 text-slate-600">{skill.intro}</p>

        <div className="mb-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-100 px-4 py-3">
            <div className="mb-1 text-[11.5px] font-semibold text-slate-500">输入</div>
            <div className="text-[12.5px] text-slate-700">{skill.input}</div>
          </div>
          <div className="rounded-xl border border-slate-100 px-4 py-3">
            <div className="mb-1 text-[11.5px] font-semibold text-slate-500">输出</div>
            <div className="text-[12.5px] text-slate-700">{skill.output}</div>
          </div>
        </div>

        {/* 可视化工作流 */}
        <div className="mb-4">
          <div className="mb-2 flex items-center gap-1.5 text-[13px] font-bold text-slate-700">
            <Zap size={14} className="text-amber-500" /> 执行工作流（{skill.workflow.length} 步）
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-5 py-4">
            {skill.workflow.map((w, i) => (
              <div key={w}>
                {i > 0 && (
                  <div className="flex flex-col items-center py-0.5">
                    <ChevronDown size={14} className="text-primary-400" />
                  </div>
                )}
                <div className="flex items-center gap-2.5">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    i === 0 ? 'bg-primary-600 text-white' : i === skill.workflow.length - 1 ? 'bg-emerald-500 text-white' : 'bg-white text-primary-600 ring-1 ring-primary-200'
                  }`}>
                    {i + 1}
                  </span>
                  <span className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-[12.5px] font-medium text-slate-700">
                    {w}
                    {(w.includes('人工确认') || w.includes('人工预览') || w.includes('人工复核')) && (
                      <span className="ml-1.5 rounded bg-amber-50 px-1 py-px text-[10px] font-medium text-amber-600">人工节点</span>
                    )}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="mb-1.5 flex items-center gap-1 text-[12px] font-semibold text-slate-500">
              <Wrench size={12} /> 调用工具
            </div>
            <div className="flex flex-wrap gap-1">
              {skill.toolIds.length === 0 && <span className="text-[11.5px] text-slate-300">纯模型执行</span>}
              {skill.toolIds.map((tid) => {
                const t = TOOLS.find((x) => x.id === tid);
                return (
                  <span key={tid} className="rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-emerald-700">
                    {t?.name ?? tid}
                  </span>
                );
              })}
            </div>
          </div>
          <div>
            <div className="mb-1.5 flex items-center gap-1 text-[12px] font-semibold text-slate-500">
              <Bot size={12} /> 绑定智能体（{boundAgents.length}）
            </div>
            <div className="space-y-1">
              {boundAgents.map((a) => (
                <div key={a.id} className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
                  <AgentAvatar agent={a} size={18} /> {a.name}
                  <CheckCircle2 size={11} className="text-emerald-500" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
