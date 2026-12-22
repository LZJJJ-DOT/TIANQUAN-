import {
  ShieldCheck, LayoutDashboard, Command, Bot, Workflow, GitMerge, Layers, Code2,
  Library, FlaskConical, Cpu, Settings, ChevronRight, AudioWaveform,
} from 'lucide-react';
import type { PageKey } from '../../types';
import { useApp } from '../../store/AppContext';

const NAV_GROUPS: { label: string; items: { key: PageKey; name: string; icon: typeof LayoutDashboard; desc: string }[] }[] = [
  {
    label: '总览',
    items: [
      { key: 'dashboard', name: '态势指挥大屏', icon: LayoutDashboard, desc: '全局态势 · 点阵地图联动' },
    ],
  },
  {
    label: '智能协同',
    items: [
      { key: 'command', name: '指挥中心', icon: Command, desc: '多智能体任务群聊' },
      { key: 'tianquan', name: '天权助手', icon: AudioWaveform, desc: '语音驱动智能体协同' },
      { key: 'agents', name: '智能体广场', icon: Bot, desc: '一支 AI 公安业务团队' },
      { key: 'skills', name: 'Skill 中心', icon: Workflow, desc: '业务经验沉淀为可复用能力' },
    ],
  },
  {
    label: '数据与多模态',
    items: [
      { key: 'datafusion', name: '数据融合中心', icon: GitMerge, desc: '让模型理解数据库' },
      { key: 'multimodal', name: '多模态中心', icon: Layers, desc: '图文音视频联合分析' },
    ],
  },
  {
    label: '研发与知识',
    items: [
      { key: 'zcode', name: 'Zcode 智能研发', icon: Code2, desc: '创建和迭代智能体' },
      { key: 'knowledge', name: '知识库', icon: Library, desc: '知识与智能问答' },
    ],
  },
  {
    label: '运营管理',
    items: [
      { key: 'evaluation', name: '评测与进化', icon: FlaskConical, desc: '持续进化闭环' },
      { key: 'models', name: '模型与工具', icon: Cpu, desc: '模型与工具接入' },
      { key: 'admin', name: '系统管理', icon: Settings, desc: '用户/权限/日志' },
    ],
  },
];

export default function Sidebar() {
  const { page, setPage } = useApp();
  return (
    <aside className="flex h-full w-[232px] shrink-0 flex-col border-r border-slate-200 bg-white">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 pb-4 pt-5">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary-700 to-primary-500 text-white shadow-md shadow-primary-200">
          <ShieldCheck size={24} />
        </div>
        <div className="leading-tight">
          <div className="text-[15px] font-bold tracking-wide text-slate-800">北京公安</div>
          <div className="text-[11px] font-medium text-slate-400">多智能体协同平台</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-2">
        {NAV_GROUPS.map((g) => (
          <div key={g.label} className="mb-3">
            <div className="px-3 pb-1.5 pt-2 text-[11px] font-semibold tracking-wider text-slate-400">{g.label}</div>
            {g.items.map((it) => {
              const active = page === it.key;
              return (
                <button
                  key={it.key}
                  onClick={() => setPage(it.key)}
                  className={`group relative mb-0.5 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    active
                      ? 'bg-primary-50 font-semibold text-primary-700'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                  }`}
                >
                  {active && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-primary-600" />}
                  <it.icon size={17} className={active ? 'text-primary-600' : 'text-slate-400 group-hover:text-slate-500'} />
                  <span className="truncate">{it.name}</span>
                  {it.key === 'command' && (
                    <span className="ml-auto flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-bold text-white">2</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* 底部定位 */}
      <div className="mx-3 mb-3 rounded-xl border border-primary-100 bg-gradient-to-br from-primary-50 to-white p-3">
        <div className="mb-1.5 text-[11px] font-semibold text-primary-700">平台核心理念</div>
        {[
          ['Zcode', '创建和迭代智能体'],
          ['AutoClaw', '组织和协同智能体'],
          ['FDE', '让智能体理解数据'],
          ['Skill', '沉淀业务经验能力'],
        ].map(([k, v]) => (
          <div key={k} className="flex items-center gap-1.5 py-0.5 text-[11px] leading-4 text-slate-500">
            <ChevronRight size={10} className="text-primary-400" />
            <span className="font-semibold text-slate-600">{k}</span>
            <span className="truncate">{v}</span>
          </div>
        ))}
      </div>

      <div className="border-t border-slate-100 px-5 py-2.5 text-[10px] leading-4 text-slate-400">
        Demo v1.0 · 演示环境
        <br />
        全部数据为本地模拟
      </div>
    </aside>
  );
}
