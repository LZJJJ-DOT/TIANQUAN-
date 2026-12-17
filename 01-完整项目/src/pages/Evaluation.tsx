import {
  FlaskConical, RefreshCw, Bot, Workflow, Star, Wrench, FileText, ClipboardCheck, Rocket,
  TrendingUp, ChevronRight, Gauge,
} from 'lucide-react';
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { EVAL_RECORDS } from '../data/misc';
import { AGENTS_BASE } from '../data/agents';
import { StatusBadge, DemoBadge, StatTile, AgentAvatar } from '../components/common';
import { useApp } from '../store/AppContext';

const LOOP = [
  { label: '业务任务', icon: FileText },
  { label: '多 Agent 执行', icon: Bot },
  { label: '用户反馈', icon: Star },
  { label: '专家修改', icon: Workflow },
  { label: '任务轨迹沉淀', icon: FileText },
  { label: 'Skill 优化', icon: Wrench },
  { label: 'Agent 优化', icon: Bot },
  { label: '自动评测', icon: ClipboardCheck },
  { label: '版本发布', icon: Rocket },
];

const CASE_VERSIONS = [
  { version: 'V1.0', date: '2026-04-02', rate: 83, change: '基础文档解析与实体抽取' },
  { version: 'V1.5', date: '2026-06-18', rate: 91, change: '专家反馈：优化案件时间线 Skill，冲突检查更严格' },
  { version: 'V2.0', date: '2026-08-30', rate: 96, change: '新增材料关联 Skill 与矛盾信息发现 Skill' },
];

const RADAR_AGENTS = ['case-material', 'data', 'video'];

export default function Evaluation() {
  const { agents } = useApp();
  const radarData = [
    { dim: '完整性', '案件材料': 96, '数据研判': 93, '视频分析': 92 },
    { dim: '一致性', '案件材料': 95, '数据研判': 96, '视频分析': 90 },
    { dim: '引用覆盖', '案件材料': 98, '数据研判': 99, '视频分析': 88 },
    { dim: 'Skill 执行', '案件材料': 97, '数据研判': 95, '视频分析': 94 },
    { dim: '时效性', '案件材料': 92, '数据研判': 97, '视频分析': 89 },
    { dim: '用户满意度', '案件材料': 4.8 * 20, '数据研判': 4.7 * 20, '视频分析': 4.6 * 20 },
  ];

  return (
    <div className="scrollbar-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-[1440px] space-y-4 p-5">
        {/* 闭环 */}
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white">
                <FlaskConical size={16} />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-800">评测与持续进化闭环</h2>
                <p className="text-[11.5px] text-slate-400">每一次任务执行都在让智能体团队变得更好</p>
              </div>
            </div>
            <DemoBadge />
          </div>
          <div className="flex items-stretch justify-between gap-1 overflow-x-auto pb-1">
            {LOOP.map((s, i) => (
              <div key={s.label} className="flex min-w-0 flex-1 items-center last:flex-none">
                <div className="flex min-w-0 flex-col items-center gap-1.5">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${i === LOOP.length - 1 ? 'bg-emerald-500 text-white' : i < 2 ? 'bg-primary-600 text-white' : 'bg-primary-50 text-primary-600'}`}>
                    <s.icon size={17} />
                  </span>
                  <span className={`whitespace-nowrap text-[10.5px] font-medium ${i === LOOP.length - 1 ? 'text-emerald-600' : 'text-slate-500'}`}>{s.label}</span>
                </div>
                {i < LOOP.length - 1 && (
                  <div className="mx-1 mb-4 h-px min-w-3 flex-1 bg-gradient-to-r from-primary-200 to-primary-100" />
                )}
              </div>
            ))}
            <RefreshCw size={16} className="mb-4 ml-1 shrink-0 animate-spin-slow text-emerald-500" />
          </div>
        </div>

        {/* 版本进化示例 + 雷达图 */}
        <div className="grid grid-cols-12 gap-4">
          <div className="card col-span-5 p-5">
            <h2 className="mb-1 flex items-center gap-1.5 text-[14px] font-bold text-slate-800">
              <TrendingUp size={15} className="text-emerald-500" /> 版本进化示例：案件材料分析助手
            </h2>
            <p className="mb-4 text-[11.5px] text-slate-400">专家反馈驱动 Skill 迭代，成功率 83% → 96%（演示数据）</p>
            <div className="mb-4 space-y-0">
              {CASE_VERSIONS.map((v, i) => (
                <div key={v.version} className="flex gap-3">
                  <div className="flex flex-col items-center self-stretch">
                    <span className={`mt-1 flex h-7 w-11 items-center justify-center rounded-lg text-[11px] font-bold ${i === CASE_VERSIONS.length - 1 ? 'bg-emerald-500 text-white' : 'bg-primary-600 text-white'}`}>
                      {v.version}
                    </span>
                    {i < CASE_VERSIONS.length - 1 && <div className="w-px flex-1 bg-primary-200" />}
                  </div>
                  <div className="flex-1 pb-4">
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] font-bold text-slate-600">任务成功率 {v.rate}%</span>
                      <span className="text-[10.5px] text-slate-400">{v.date}</span>
                      {i > 0 && <span className="rounded bg-emerald-50 px-1.5 text-[10px] font-semibold text-emerald-600">+{v.rate - CASE_VERSIONS[i - 1].rate}%</span>}
                    </div>
                    <p className="mt-0.5 text-[11.5px] leading-4 text-slate-500">{v.change}</p>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-gradient-to-r from-primary-400 to-emerald-500 transition-all duration-700" style={{ width: `${v.rate}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-2.5">
              <BarChart data={CASE_VERSIONS.map((v) => ({ name: v.version, 成功率: v.rate }))} width={380} height={120} margin={{ top: 4, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <YAxis domain={[70, 100]} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                <Bar dataKey="成功率" radius={[4, 4, 0, 0]}>
                  {CASE_VERSIONS.map((v, i) => (
                    <Cell key={v.version} fill={i === CASE_VERSIONS.length - 1 ? '#10B981' : '#376DE8'} />
                  ))}
                </Bar>
              </BarChart>
            </div>
          </div>

          <div className="card col-span-4 p-5">
            <h2 className="mb-1 flex items-center gap-1.5 text-[14px] font-bold text-slate-800">
              <Gauge size={15} className="text-violet-500" /> 质量雷达（多维评测）
            </h2>
            <p className="mb-2 text-[11.5px] text-slate-400">由任务评测助手按 6 个维度持续评测（满分 100）</p>
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer>
                <RadarChart data={radarData} outerRadius="72%">
                  <PolarGrid stroke="#E2E8F0" />
                  <PolarAngleAxis dataKey="dim" tick={{ fontSize: 10.5, fill: '#64748B' }} />
                  <Radar name="案件材料" dataKey="案件材料" stroke="#1D52CE" fill="#1D52CE" fillOpacity={0.12} />
                  <Radar name="数据研判" dataKey="数据研判" stroke="#10B981" fill="#10B981" fillOpacity={0.10} />
                  <Radar name="视频分析" dataKey="视频分析" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.08} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-4 text-[11px]">
              {[['#1D52CE', '案件材料'], ['#10B981', '数据研判'], ['#F59E0B', '视频分析']].map(([c, l]) => (
                <span key={l} className="flex items-center gap-1 text-slate-500">
                  <span className="h-2 w-2 rounded-full" style={{ background: c }} /> {l}
                </span>
              ))}
            </div>
          </div>

          <div className="col-span-3 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <StatTile icon={ClipboardCheck} label="今日评测" value={18} tone="violet" />
              <StatTile icon={Star} label="用户好评率" value="94.2%" tone="amber" />
              <StatTile icon={Wrench} label="本月 Skill 迭代" value={12} tone="blue" />
              <StatTile icon={Rocket} label="本月版本发布" value={5} tone="green" />
            </div>
            <div className="card p-4">
              <h3 className="mb-2 text-[13px] font-bold text-slate-700">专家反馈看板（演示）</h3>
              <div className="space-y-2">
                {[
                  ['案件材料 Agent', '时间线冲突检查建议更严格', '已采纳 · V1.5'],
                  ['视频分析 Agent', '多路视频需统一时间轴', '已采纳 · V2.0'],
                  ['报告 Agent', '报告需单列「待核验」章节', '评审中'],
                ].map(([a, fb, st]) => (
                  <div key={fb} className="rounded-lg border border-slate-100 px-2.5 py-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                      <ChevronRight size={11} className="text-primary-500" /> {a}
                    </div>
                    <div className="mt-0.5 pl-4 text-[11px] leading-4 text-slate-500">{fb}</div>
                    <div className="mt-1 pl-4">
                      <StatusBadge tone={st.startsWith('已采纳') ? 'green' : 'amber'}>{st}</StatusBadge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 评测记录 */}
        <div className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[14px] font-bold text-slate-800">评测记录（{EVAL_RECORDS.length} 条）</h2>
            <DemoBadge />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-100 text-[11.5px] text-slate-400">
                  <th className="pb-2 pr-3 font-medium">时间</th>
                  <th className="pb-2 pr-3 font-medium">被评测智能体</th>
                  <th className="pb-2 pr-3 font-medium">任务类型</th>
                  <th className="pb-2 pr-3 font-medium">完整性</th>
                  <th className="pb-2 pr-3 font-medium">一致性</th>
                  <th className="pb-2 pr-3 font-medium">引用</th>
                  <th className="pb-2 pr-3 font-medium">Skill 执行</th>
                  <th className="pb-2 pr-3 font-medium">综合</th>
                  <th className="pb-2 font-medium">结论</th>
                </tr>
              </thead>
              <tbody>
                {EVAL_RECORDS.map((e) => {
                  const a = AGENTS_BASE.find((x) => x.id === e.agentId);
                  return (
                    <tr key={e.id} className="border-b border-slate-50 hover:bg-slate-50/60">
                      <td className="py-2 pr-3 text-slate-400">{e.time}</td>
                      <td className="py-2 pr-3">
                        {a && (
                          <span className="flex items-center gap-1.5 font-medium text-slate-700">
                            <AgentAvatar agent={agents.find((x) => x.id === a.id) ?? a} size={20} /> {a.name}
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-slate-500">{e.taskType}</td>
                      {[e.completeness, e.consistency, e.citation, e.skillExec, e.overall].map((v, i) => (
                        <td key={i} className="py-2 pr-3">
                          <span className={`tabular-nums font-semibold ${v >= 95 ? 'text-emerald-600' : v >= 90 ? 'text-primary-600' : 'text-amber-600'}`}>{v}</span>
                        </td>
                      ))}
                      <td className="py-2">
                        <StatusBadge tone={e.conclusion === '优秀' ? 'green' : e.conclusion === '良好' ? 'blue' : e.conclusion === '合格' ? 'gray' : 'amber'}>
                          {e.conclusion}
                        </StatusBadge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
