import { useEffect, useState } from 'react';
import { Bell, ChevronDown, CircleCheck, Settings, ShieldAlert, Sparkles, PlugZap, Zap } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import type { PageKey } from '../../types';

const PAGE_TITLE: Record<PageKey, [string, string]> = {
  dashboard: ['工作台', '我的 AI 团队今天正在做什么'],
  command: ['多智能体指挥中心', '一个主智能体 + N 个专业子智能体，像工作群一样协作'],
  tianquan: ['天权助手', '语音驱动 · 智能协同 · 一声令下，智能体协同执行'],
  agents: ['智能体广场', '一支可随时组队的 AI 公安业务团队'],
  skills: ['Skill 中心', 'Agent 决定"谁来干"，Skill 决定"怎么干"'],
  datafusion: ['数据融合中心（FDE）', '让模型理解数据库，而不仅仅查询数据库'],
  multimodal: ['多模态中心', '图片 / 视频 / 音频 / PDF 联合分析'],
  zcode: ['Zcode 智能研发', 'Zcode 造智能体 · AutoClaw 用智能体'],
  knowledge: ['知识库与智能问答', 'Agentic Search：提问即分析'],
  evaluation: ['评测与持续进化', '业务任务 → 多 Agent 执行 → 反馈 → 进化闭环'],
  models: ['模型与工具中心', '模型与工具统一接入与绑定'],
  admin: ['系统管理', '用户 / 权限 / 日志 / 系统状态'],
};

export default function Header() {
  const { page, notifications, markAllRead, toast, setApiOpen, apiReady, demoMode } = useApp();
  const [openPanel, setOpenPanel] = useState<'bell' | 'status' | 'setting' | null>(null);
  const [now, setNow] = useState(new Date());
  const unread = notifications.filter((n) => !n.read).length;
  const [title, desc] = PAGE_TITLE[page];

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  return (
    <header className="relative z-30 flex h-[60px] shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6">
      <div>
        <h1 className="text-[17px] font-bold text-slate-800">{title}</h1>
        <p className="text-xs text-slate-400">{desc}</p>
      </div>

      <div className="flex items-center gap-2">
        {/* 演示标识 */}
        <span className="hidden items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-600 xl:inline-flex">
          <ShieldAlert size={12} />
          演示环境 · 数据均为模拟
        </span>

        {/* 演示/真实模式指示 */}
        <button
          onClick={() => setApiOpen(true)}
          title={demoMode ? '演示模式（点击配置 API 切换真实调用）' : '真实调用模式（点击配置 API）'}
          className={`hidden items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition xl:inline-flex ${
            apiReady
              ? 'border-amber-300 bg-amber-50 text-amber-600 hover:bg-amber-100'
              : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
          }`}
        >
          <Zap size={12} />
          {apiReady ? '真实调用' : '演示模式'}
        </button>

        {/* 系统状态 */}
        <div className="relative">
          <button
            onClick={() => setOpenPanel(openPanel === 'status' ? null : 'status')}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50"
          >
            <CircleCheck size={14} className="text-emerald-500" />
            系统正常
          </button>
          {openPanel === 'status' && (
            <Panel onClose={() => setOpenPanel(null)} title="系统状态">
              {[
                ['协同调度引擎', '正常', '12 个任务并行中'],
                ['模型服务（GLM-5.3）', '正常', '延迟 420ms'],
                ['FDE 统一数据空间', '正常', '10 个数据源在线'],
                ['Skill 运行时', '正常', '今日调用 853 次'],
              ].map(([k, s, d]) => (
                <div key={k} className="flex items-center justify-between border-b border-slate-50 py-2 last:border-0">
                  <div>
                    <div className="text-xs font-medium text-slate-700">{k}</div>
                    <div className="text-[11px] text-slate-400">{d}</div>
                  </div>
                  <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                    <CircleCheck size={12} /> {s}
                  </span>
                </div>
              ))}
            </Panel>
          )}
        </div>

        {/* 消息 */}
        <div className="relative">
          <button
            onClick={() => setOpenPanel(openPanel === 'bell' ? null : 'bell')}
            className="relative flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-50"
          >
            <Bell size={17} />
            {unread > 0 && (
              <span className="absolute right-1 top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-red-500 px-0.5 text-[9px] font-bold text-white">
                {unread}
              </span>
            )}
          </button>
          {openPanel === 'bell' && (
            <Panel onClose={() => setOpenPanel(null)} title={`消息（${notifications.length}）`} action={markAllRead} actionText="全部已读">
              {notifications.map((n) => (
                <div key={n.id} className={`flex gap-2 border-b border-slate-50 px-1 py-2 last:border-0 ${n.read ? 'opacity-60' : ''}`}>
                  <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${n.type === 'confirm' ? 'bg-amber-500' : n.type === 'publish' ? 'bg-violet-500' : 'bg-primary-500'}`} />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-slate-700">{n.title}</div>
                    <div className="truncate text-[11px] text-slate-400">{n.detail}</div>
                  </div>
                  <span className="ml-auto shrink-0 text-[10px] text-slate-400">{n.time}</span>
                </div>
              ))}
            </Panel>
          )}
        </div>

        {/* 设置 */}
        <div className="relative">
          <button
            onClick={() => setOpenPanel(openPanel === 'setting' ? null : 'setting')}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-50"
          >
            <Settings size={16} />
          </button>
          {openPanel === 'setting' && (
            <Panel onClose={() => setOpenPanel(null)} title="设置">
              <button
                onClick={() => { setOpenPanel(null); setApiOpen(true); }}
                className="mb-1 flex w-full items-center gap-2 rounded-lg border border-primary-100 bg-primary-50/60 px-2.5 py-2 text-left text-xs font-semibold text-primary-700 hover:bg-primary-50"
              >
                <PlugZap size={13} /> API 配置（智谱 / BIGMODEL）
                <span className={`ml-auto rounded px-1 py-px text-[9.5px] font-medium ${apiReady ? 'bg-amber-400 text-white' : 'bg-primary-100 text-primary-600'}`}>
                  {apiReady ? '真实调用' : '演示'}
                </span>
              </button>
              <button
                onClick={() => { setOpenPanel(null); window.location.hash = '#/welcome'; }}
                className="mb-1 flex w-full items-center gap-2 rounded-lg border border-primary-100 bg-primary-50/60 px-2.5 py-2 text-left text-xs font-semibold text-primary-700 hover:bg-primary-50"
              >
                <Sparkles size={13} /> 返回启动页
                <span className="ml-auto font-mono text-[10px] font-normal text-primary-400">#/welcome</span>
              </button>
              {['个人偏好', '通知设置', '界面主题（蓝白）', '帮助与支持'].map((s) => (
                <button
                  key={s}
                  onClick={() => { toast(s + '（演示环境）', 'info'); setOpenPanel(null); }}
                  className="block w-full rounded px-1 py-1.5 text-left text-xs text-slate-600 hover:bg-slate-50"
                >
                  {s}
                </button>
              ))}
            </Panel>
          )}
        </div>

        <div className="mx-1 h-6 w-px bg-slate-200" />

        {/* 用户 */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-primary-600 to-primary-400 text-xs font-bold text-white">
            张警官
          </div>
          <div className="hidden leading-tight md:block">
            <div className="flex items-center gap-1 text-[13px] font-semibold text-slate-700">
              张警官 <ChevronDown size={12} className="text-slate-400" />
            </div>
            <div className="text-[11px] text-slate-400">北京市公安局某业务部门</div>
          </div>
          <div className="ml-1 hidden text-right text-[11px] leading-4 text-slate-400 lg:block">
            <div>{now.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' })}</div>
            <div className="tabular-nums">{now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</div>
          </div>
        </div>
      </div>
    </header>
  );
}

function Panel({
  children,
  onClose,
  title,
  action,
  actionText,
}: {
  children: React.ReactNode;
  onClose: () => void;
  title: string;
  action?: () => void;
  actionText?: string;
}) {
  return (
    <>
      <div className="fixed inset-0 z-10" onClick={onClose} />
      <div className="absolute right-0 top-10 z-20 w-80 animate-fade-in rounded-xl border border-slate-200 bg-white p-3 shadow-pop">
        <div className="mb-1 flex items-center justify-between px-1">
          <span className="text-xs font-semibold text-slate-700">{title}</span>
          {action && actionText && (
            <button onClick={action} className="text-[11px] text-primary-600 hover:underline">
              {actionText}
            </button>
          )}
        </div>
        <div className="max-h-80 overflow-y-auto scrollbar-thin">{children}</div>
      </div>
    </>
  );
}
