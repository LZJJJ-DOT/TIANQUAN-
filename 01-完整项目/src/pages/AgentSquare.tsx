import { useMemo, useState } from 'react';
import {
  Search, Bot, Cpu, Workflow, Wrench, Library, History, Activity, ChevronRight, X,
  ArrowUp, ArrowDown, Plus, Trash2, Power, ArrowLeft, BookOpen, Gauge, ListTodo, Timer,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { AGENT_CATEGORY_LABEL, AGENT_STATUS_LABEL, SKILL_CATEGORY_LABEL, type Agent, type AgentCategory, type Skill } from '../types';
import { AgentAvatar, StatusBadge, DemoBadge, StatTile, Sparkline, RunStatusBadge } from '../components/common';
import { SKILLS } from '../data/skills';
import { MODELS } from '../data/models';
import { KB_LIST, RUN_RECORDS } from '../data/misc';
import { TOOLS } from '../data/tools';

const CATS: { key: AgentCategory | 'all'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'business', label: '业务类' },
  { key: 'data', label: '数据类' },
  { key: 'dev', label: '研发类' },
  { key: 'multimodal', label: '多模态类' },
  { key: 'knowledge', label: '知识类' },
  { key: 'manage', label: '管理类' },
];

export default function AgentSquare() {
  const { agents, setDetailAgentId, detailAgentId, playTask, toast, addTask } = useApp();
  const [cat, setCat] = useState<AgentCategory | 'all'>('all');
  const [q, setQ] = useState('');

  const list = agents.filter(
    (a) => a.published && (cat === 'all' || a.category === cat) && (!q || a.name.includes(q) || a.role.includes(q) || a.intro.includes(q)),
  );

  if (detailAgentId) {
    const agent = agents.find((a) => a.id === detailAgentId);
    if (agent) return <AgentDetail agent={agent} />;
  }

  const useNow = (a: Agent) => {
    if (a.id === 'master') {
      playTask('task-demo1');
      return;
    }
    const id = addTask({
      title: `与${a.short}协作的专项任务`,
      desc: `调用 ${a.name} 完成${a.role}相关任务（演示）`,
      creator: '张警官', master: 'master', agents: [a.id],
      status: 'running', createdAt: '2026-09-18 09:50', duration: '进行中', result: '执行中',
      progress: 0, phase: '任务创建', favorite: false, tag: '广场发起',
    });
    playTask(id);
  };

  return (
    <div className="scrollbar-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-[1440px] space-y-4 p-5">
        {/* 顶部 */}
        <div className="card flex items-center gap-4 px-5 py-4">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜索智能体：名称 / 职责 / 能力…"
              className="inp pl-9"
            />
          </div>
          <div className="flex gap-1">
            {CATS.map((c) => (
              <button
                key={c.key}
                onClick={() => setCat(c.key)}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                  cat === c.key ? 'bg-primary-600 text-white shadow-sm' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between px-1">
          <div className="text-[12.5px] text-slate-400">
            共 <b className="text-slate-600">{list.length}</b> 个智能体 · 应用商店式管理 · 全部由平台统一调度
          </div>
          <DemoBadge />
        </div>

        {/* 卡片网格 */}
        <div className="grid grid-cols-3 gap-3 xl:grid-cols-4">
          {list.map((a) => (
            <div key={a.id} className="card card-hover flex flex-col p-4">
              <div className="flex items-start gap-3">
                <AgentAvatar agent={a} size={44} showStatus ring={a.isMaster} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[14px] font-bold text-slate-800">{a.name}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <StatusBadge tone={a.isMaster ? 'blue' : 'gray'}>{AGENT_CATEGORY_LABEL[a.category]}</StatusBadge>
                    <StatusBadge tone={a.status === 'busy' ? 'blue' : a.status === 'online' ? 'green' : 'amber'} dot>
                      {AGENT_STATUS_LABEL[a.status]}
                    </StatusBadge>
                  </div>
                </div>
              </div>
              <p className="mt-2.5 line-clamp-2 min-h-[36px] text-[12px] leading-[18px] text-slate-500">{a.role}。{a.intro.slice(0, 46)}…</p>
              <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-lg bg-slate-50 px-2 py-2 text-center">
                {[
                  [String(a.skills.length), 'Skill'],
                  [String(a.toolIds.length), '工具'],
                  [String(a.kbIds.length || '—'), '知识库'],
                  [String(a.todayTasks), '今日任务'],
                ].map(([v, l]) => (
                  <div key={l}>
                    <div className="text-[13px] font-bold tabular-nums text-primary-700">{v}</div>
                    <div className="text-[10px] text-slate-400">{l}</div>
                  </div>
                ))}
              </div>
              <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                <Cpu size={11} /> {MODELS.find((m) => m.id === a.modelId)?.name}
                <span className="ml-auto">成功率 <b className="text-emerald-600">{a.successRate || '—'}%</b></span>
              </div>
              <div className="mt-3 flex gap-1.5 border-t border-slate-50 pt-3">
                <button onClick={() => useNow(a)} className="flex-1 rounded-lg bg-primary-600 py-1.5 text-[12px] font-semibold text-white transition hover:bg-primary-700">
                  立即使用
                </button>
                <button
                  onClick={() => toast(`已将「${a.short}」加入当前任务群（演示）`, 'info')}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] font-medium text-slate-600 hover:border-primary-300 hover:text-primary-600"
                >
                  加入任务
                </button>
                <button
                  onClick={() => setDetailAgentId(a.id)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] font-medium text-slate-600 hover:border-primary-300 hover:text-primary-600"
                >
                  查看详情
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ==================== 智能体详情 ==================== */
function AgentDetail({ agent }: { agent: Agent }) {
  const { setDetailAgentId, updateAgent, toast, tasks } = useApp();
  const [tab, setTab] = useState<'intro' | 'skills' | 'tools' | 'kb' | 'tasks' | 'stats' | 'versions'>('intro');
  const [configOpen, setConfigOpen] = useState(false);

  const boundSkills = useMemo(
    () => agent.skills.map((ref) => ({ ref, skill: SKILLS.find((s) => s.id === ref.skillId) })).filter((x) => x.skill) as { ref: Agent['skills'][0]; skill: Skill }[],
    [agent.skills],
  );
  const recentRuns = RUN_RECORDS.filter((r) => r.agentId === agent.id).slice(0, 8);
  const recentTasks = tasks.filter((t) => t.agents.includes(agent.id)).slice(0, 6);
  const trend = useMemo(() => Array.from({ length: 12 }, (_, i) => 30 + ((agent.totalTasks / 100 + i * 7) % 60)), [agent.totalTasks]);

  const TABS = [
    ['intro', '能力介绍', BookOpen], ['skills', `Skill (${agent.skills.length})`, Workflow], ['tools', `工具 (${agent.toolIds.length})`, Wrench],
    ['kb', '知识库', Library], ['tasks', '近期任务', ListTodo], ['stats', '运行统计', Gauge], ['versions', '版本历史', History],
  ] as const;

  return (
    <div className="scrollbar-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-[1200px] space-y-4 p-5">
        <button onClick={() => setDetailAgentId(null)} className="flex items-center gap-1 text-[12.5px] font-medium text-slate-400 hover:text-primary-600">
          <ArrowLeft size={14} /> 返回智能体广场
        </button>

        {/* 头部 */}
        <div className="card relative overflow-hidden p-5">
          <div className="bg-blueprint absolute inset-0 opacity-70" />
          <div className="relative flex items-start gap-4">
            <AgentAvatar agent={agent} size={72} showStatus ring={agent.isMaster} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[19px] font-bold text-slate-800">{agent.name}</h1>
                <StatusBadge tone="blue">{AGENT_CATEGORY_LABEL[agent.category]}</StatusBadge>
                <StatusBadge tone={agent.status === 'online' || agent.status === 'busy' ? 'green' : 'amber'} dot>
                  {AGENT_STATUS_LABEL[agent.status]}
                </StatusBadge>
                <StatusBadge tone="gray">版本 {agent.version}</StatusBadge>
                {agent.isMaster && <StatusBadge tone="violet">主智能体</StatusBadge>}
              </div>
              <p className="mt-1.5 max-w-3xl text-[13px] leading-6 text-slate-500">{agent.intro}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-[12px] text-slate-500">
                <span className="flex items-center gap-1">
                  <Cpu size={13} className="text-slate-400" /> 绑定模型：
                  <select
                    value={agent.modelId}
                    onChange={(e) => {
                      updateAgent(agent.id, { modelId: e.target.value });
                      toast(`已将「${agent.name}」的模型切换为 ${MODELS.find((m) => m.id === e.target.value)?.name}，广场卡片同步更新`);
                    }}
                    className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[12px] font-medium text-primary-700 outline-none"
                  >
                    {MODELS.filter((m) => ['glm-5.3', 'glm-5.3-flash', 'glm-5.3v'].includes(m.id)).map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </span>
                <span className="flex items-center gap-1"><Workflow size={13} className="text-slate-400" /> {agent.skills.length} 个 Skill</span>
                <span className="flex items-center gap-1"><Wrench size={13} className="text-slate-400" /> {agent.toolIds.length} 个工具</span>
                <span className="flex items-center gap-1"><Library size={13} className="text-slate-400" /> {agent.kbIds.length} 个知识库</span>
                <span className="flex items-center gap-1"><Timer size={13} className="text-slate-400" /> 平均耗时 {agent.avgDuration}</span>
              </div>
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-2">
              <div className="rounded-xl border border-slate-100 bg-white px-4 py-2.5 text-center">
                <div className="text-[18px] font-bold tabular-nums text-primary-700">{agent.totalTasks.toLocaleString()}</div>
                <div className="text-[10.5px] text-slate-400">累计任务</div>
              </div>
              <div className="rounded-xl border border-slate-100 bg-white px-4 py-2.5 text-center">
                <div className="text-[18px] font-bold tabular-nums text-emerald-600">{agent.successRate || '—'}%</div>
                <div className="text-[10.5px] text-slate-400">任务成功率</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="card flex items-center gap-1 px-3 py-2">
          {TABS.map(([k, l, Ic]) => (
            <button
              key={k}
              onClick={() => setTab(k as typeof tab)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition ${
                tab === k ? 'bg-primary-50 text-primary-700' : 'text-slate-500 hover:bg-slate-50'
              }`}
            >
              <Ic size={14} /> {l}
            </button>
          ))}
          <button
            onClick={() => setConfigOpen(true)}
            className="ml-auto flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-primary-700"
          >
            <Workflow size={14} /> 配置 Skill
          </button>
        </div>

        <div className="card min-h-[300px] p-5">
          {tab === 'intro' && (
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-[13.5px] font-bold text-slate-700">职责范围</div>
                <div className="flex flex-wrap gap-2">
                  {agent.duties.map((d) => (
                    <span key={d} className="flex items-center gap-1 rounded-lg border border-primary-100 bg-primary-50/50 px-2.5 py-1 text-[12px] text-primary-700">
                      <ChevronRight size={12} /> {d}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 text-[13.5px] font-bold text-slate-700">能力说明</div>
                <p className="rounded-xl bg-slate-50 px-4 py-3 text-[12.5px] leading-6 text-slate-600">{agent.intro}</p>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-dashed border-slate-200 px-4 py-2.5 text-[11.5px] text-slate-400">
                <Bot size={13} /> Agent 决定「谁来干」，Skill 决定「它会怎么干」，工具决定「它调用什么能力」。
                <DemoBadge />
              </div>
            </div>
          )}

          {tab === 'skills' && (
            <div className="space-y-2">
              {boundSkills.map(({ ref, skill }) => (
                <div key={skill.id} className="flex items-center gap-3 rounded-xl border border-slate-100 px-3.5 py-2.5 hover:border-primary-100">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-50 text-primary-600">
                    <Workflow size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-slate-700">{skill.name}</span>
                      <StatusBadge tone="gray">{SKILL_CATEGORY_LABEL[skill.category]}</StatusBadge>
                      <StatusBadge tone="gray">v{skill.version.replace('v', '')}</StatusBadge>
                    </div>
                    <div className="truncate text-[11.5px] text-slate-400">{skill.intro}</div>
                  </div>
                  <div className="shrink-0 text-right text-[11px] text-slate-400">
                    <div>调用 {skill.calls.toLocaleString()} 次</div>
                    <div className="text-emerald-600">成功率 {skill.successRate}%</div>
                  </div>
                  <button
                    onClick={() => {
                      updateAgent(agent.id, { skills: agent.skills.map((s) => (s.skillId === skill.id ? { ...s, enabled: !s.enabled } : s)) });
                      toast(ref.enabled ? `已禁用 Skill「${skill.name}」` : `已启用 Skill「${skill.name}」`, 'info');
                    }}
                    className={`flex w-14 shrink-0 items-center justify-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium ${
                      ref.enabled ? 'border-emerald-200 bg-emerald-50 text-emerald-600' : 'border-slate-200 text-slate-400'
                    }`}
                  >
                    <Power size={11} /> {ref.enabled ? '启用' : '禁用'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === 'tools' && (
            <div className="grid grid-cols-3 gap-3">
              {agent.toolIds.map((tid) => (
                <ToolMiniCard key={tid} tid={tid} />
              ))}
            </div>
          )}

          {tab === 'kb' && (
            <div className="grid grid-cols-3 gap-3">
              {agent.kbIds.length === 0 && <div className="col-span-3 py-10 text-center text-[12.5px] text-slate-300">该智能体未绑定知识库（依赖通用能力）</div>}
              {agent.kbIds.map((kid) => {
                const kb = KB_LIST.find((k) => k.id === kid);
                if (!kb) return null;
                return (
                  <div key={kid} className="rounded-xl border border-slate-100 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className={`flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br ${kb.color} text-white`}>
                        <Library size={15} />
                      </span>
                      <div>
                        <div className="text-[13px] font-semibold text-slate-700">{kb.name}</div>
                        <div className="text-[11px] text-slate-400">{kb.docs} 篇文档 · {kb.chunks.toLocaleString()} 切片</div>
                      </div>
                    </div>
                    <p className="mt-2 text-[11.5px] leading-5 text-slate-500">{kb.desc}</p>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'tasks' && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-slate-100 text-[11.5px] text-slate-400">
                    <th className="pb-2 pr-3 font-medium">任务</th><th className="pb-2 pr-3 font-medium">时间</th>
                    <th className="pb-2 pr-3 font-medium">调用 Skill</th><th className="pb-2 pr-3 font-medium">耗时</th><th className="pb-2 font-medium">状态</th>
                  </tr>
                </thead>
                <tbody>
                  {recentRuns.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[12px] text-slate-300">该智能体暂无独立运行记录（作为工作组成员参与协同任务）</td>
                    </tr>
                  )}
                  {recentRuns.map((r) => (
                    <tr key={r.id} className="border-b border-slate-50">
                      <td className="py-2 pr-3 font-medium text-slate-700">{r.task}</td>
                      <td className="py-2 pr-3 text-slate-400">{r.time}</td>
                      <td className="py-2 pr-3 text-slate-500">{r.skill}</td>
                      <td className="py-2 pr-3 tabular-nums text-slate-500">{r.duration}</td>
                      <td className="py-2"><StatusBadge tone={r.status === '成功' ? 'green' : r.status === '重试' ? 'amber' : 'red'}>{r.status}</StatusBadge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {recentTasks.length > 0 && (
                <div className="mt-4">
                  <div className="mb-2 text-[12.5px] font-semibold text-slate-600">参与的协同任务</div>
                  <div className="flex flex-wrap gap-2">
                    {recentTasks.map((t) => (
                      <span key={t.id} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-[12px] text-slate-600">
                        {t.title}
                        <RunStatusBadge status={t.status} label={t.status === 'done' ? '完成' : t.status === 'running' ? '执行中' : t.status} />
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'stats' && (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-3">
                <StatTile icon={ListTodo} label="累计任务" value={agent.totalTasks.toLocaleString()} tone="blue" />
                <StatTile icon={Gauge} label="成功率" value={`${agent.successRate || '—'}%`} tone="green" />
                <StatTile icon={Timer} label="平均耗时" value={agent.avgDuration} tone="amber" />
                <StatTile icon={Activity} label="今日任务" value={agent.todayTasks} tone="violet" />
              </div>
              <div className="rounded-xl border border-slate-100 px-4 py-3">
                <div className="mb-1 text-[12.5px] font-semibold text-slate-600">近 12 周任务量趋势（演示）</div>
                <Sparkline data={trend} width={640} height={64} />
              </div>
              <div className="rounded-xl border border-slate-100 px-4 py-3 text-[12px] leading-6 text-slate-500">
                最近使用：{agent.lastUsed} · 数据由任务评测助手与智能体运营助手统计生成（演示数据）
              </div>
            </div>
          )}

          {tab === 'versions' && (
            <div className="space-y-0">
              {[...agent.versions].reverse().map((v, i) => (
                <div key={v.version} className="flex gap-3">
                  <div className="flex flex-col items-center self-stretch">
                    <span className={`mt-1 h-2.5 w-2.5 rounded-full ${i === 0 ? 'bg-primary-600 ring-4 ring-primary-100' : 'bg-slate-300'}`} />
                    {i < agent.versions.length - 1 && <div className="w-px flex-1 bg-slate-200" />}
                  </div>
                  <div className="flex-1 pb-5">
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-bold text-slate-700">{v.version}</span>
                      <StatusBadge tone="gray">{v.date}</StatusBadge>
                      <span className="text-[11.5px] text-slate-400">任务成功率 <b className="text-emerald-600">{v.successRate}%</b></span>
                    </div>
                    <p className="mt-1 text-[12px] leading-5 text-slate-500">{v.changes}</p>
                    <div className="mt-1.5 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-gradient-to-r from-primary-400 to-emerald-500" style={{ width: `${v.successRate}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {configOpen && <SkillConfigModal agent={agent} onClose={() => setConfigOpen(false)} />}
    </div>
  );
}

function ToolMiniCard({ tid }: { tid: string }) {
  const t = TOOLS.find((x) => x.id === tid);
  if (!t) return null;
  return (
    <div className="rounded-xl border border-slate-100 px-3.5 py-3">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
          <Wrench size={15} />
        </span>
        <div className="min-w-0">
          <div className="truncate font-mono text-[12.5px] font-semibold text-slate-700">{t.name}</div>
          <div className="text-[10.5px] text-emerald-600">● Connected</div>
        </div>
      </div>
      <p className="mt-1.5 line-clamp-2 text-[11px] leading-4 text-slate-400">{t.desc}</p>
    </div>
  );
}

/* ==================== Skill 配置弹窗 ==================== */
function SkillConfigModal({ agent, onClose }: { agent: Agent; onClose: () => void }) {
  const { updateAgent, toast } = useApp();
  const [bound, setBound] = useState(agent.skills.map((s) => ({ ...s })));
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('all');

  const available = SKILLS.filter(
    (s) => !bound.some((b) => b.skillId === s.id) && (!q || s.name.includes(q)) && (cat === 'all' || s.category === cat),
  );
  const boundSkills = bound
    .map((ref) => ({ ref, skill: SKILLS.find((s) => s.id === ref.skillId) }))
    .filter((x): x is { ref: (typeof bound)[0]; skill: Skill } => !!x.skill)
    .sort((a, b) => a.ref.priority - b.ref.priority);

  const apply = () => {
    updateAgent(agent.id, { skills: bound });
    toast(`「${agent.name}」的 Skill 配置已更新（${bound.filter((b) => b.enabled).length} 个启用）`);
    onClose();
  };

  const move = (i: number, dir: -1 | 1) => {
    setBound((bs) => {
      const arr = [...bs];
      const target = arr.findIndex((x) => x.skillId === boundSkills[i].skill.id);
      const swap = arr.findIndex((x) => x.skillId === boundSkills[i + dir].skill.id);
      [arr[target], arr[swap]] = [arr[swap], arr[target]];
      return arr;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-6" onClick={onClose}>
      <div className="flex h-[600px] w-[860px] flex-col overflow-hidden rounded-2xl bg-white shadow-pop animate-msg-in" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div>
            <div className="text-[15px] font-bold text-slate-800">配置 Skill — {agent.name}</div>
            <div className="text-[11.5px] text-slate-400">左侧为可用 Skill 库，右侧为当前绑定（支持启用/禁用与优先级调整）</div>
          </div>
          <button onClick={onClose} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-2">
          {/* 可用 */}
          <div className="flex min-h-0 flex-col border-r border-slate-100 p-3.5">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-[12.5px] font-semibold text-slate-600">可用 Skill（{available.length}）</span>
            </div>
            <div className="relative mb-2">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索 Skill…" className="inp py-1.5 pl-8 text-xs" />
            </div>
            <div className="mb-2 flex flex-wrap gap-1">
              {(['all', ...Object.keys(SKILL_CATEGORY_LABEL)] as string[]).map((c) => (
                <button
                  key={c}
                  onClick={() => setCat(c)}
                  className={`rounded px-1.5 py-0.5 text-[10.5px] font-medium ${cat === c ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-500'}`}
                >
                  {c === 'all' ? '全部' : SKILL_CATEGORY_LABEL[c as Skill['category']]}
                </button>
              ))}
            </div>
            <div className="scrollbar-thin min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
              {available.slice(0, 60).map((s) => (
                <div key={s.id} className="group flex items-center gap-2 rounded-lg border border-slate-100 px-2.5 py-1.5 hover:border-primary-200">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-medium text-slate-700">{s.name}</div>
                    <div className="truncate text-[10.5px] text-slate-400">{s.intro}</div>
                  </div>
                  <button
                    onClick={() => setBound((bs) => [...bs, { skillId: s.id, enabled: true, priority: bs.length + 1 }])}
                    className="flex shrink-0 items-center gap-0.5 rounded-md border border-primary-200 px-1.5 py-0.5 text-[10.5px] font-medium text-primary-600 opacity-0 transition group-hover:opacity-100"
                  >
                    <Plus size={10} /> 添加
                  </button>
                </div>
              ))}
            </div>
          </div>
          {/* 绑定 */}
          <div className="flex min-h-0 flex-col p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-slate-600">当前绑定（{bound.length}）</span>
              <span className="text-[10.5px] text-slate-400">按优先级排序（越靠上越优先）</span>
            </div>
            <div className="scrollbar-thin min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
              {boundSkills.map(({ ref, skill }, i) => (
                <div key={skill.id} className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${ref.enabled ? 'border-primary-100 bg-primary-50/40' : 'border-slate-100 opacity-60'}`}>
                  <div className="flex shrink-0 flex-col">
                    <button disabled={i === 0} onClick={() => move(i, -1)} className="text-slate-300 hover:text-primary-600 disabled:opacity-30"><ArrowUp size={11} /></button>
                    <button disabled={i === boundSkills.length - 1} onClick={() => move(i, 1)} className="text-slate-300 hover:text-primary-600 disabled:opacity-30"><ArrowDown size={11} /></button>
                  </div>
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-white text-[10px] font-bold text-primary-600">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-medium text-slate-700">{skill.name}</div>
                    <div className="truncate text-[10.5px] text-slate-400">{SKILL_CATEGORY_LABEL[skill.category]} · 成功率 {skill.successRate}%</div>
                  </div>
                  <button
                    onClick={() => setBound((bs) => bs.map((b) => (b.skillId === skill.id ? { ...b, enabled: !b.enabled } : b)))}
                    className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10.5px] font-medium ${ref.enabled ? 'border-emerald-200 bg-emerald-50 text-emerald-600' : 'border-slate-200 text-slate-400'}`}
                  >
                    {ref.enabled ? '启用' : '禁用'}
                  </button>
                  <button
                    onClick={() => setBound((bs) => bs.filter((b) => b.skillId !== skill.id))}
                    className="shrink-0 text-slate-300 hover:text-red-500"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
              {boundSkills.length === 0 && <div className="py-10 text-center text-xs text-slate-300">暂未绑定任何 Skill</div>}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
          <button onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-[12.5px] font-medium text-slate-500 hover:bg-slate-50">取消</button>
          <button onClick={apply} className="rounded-lg bg-primary-600 px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-primary-700">保存配置</button>
        </div>
      </div>
    </div>
  );
}
