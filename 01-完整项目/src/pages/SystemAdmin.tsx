import { useEffect, useState } from 'react';
import {
  Settings, Users, ShieldCheck, ScrollText, Server, Info, HardDrive, Cpu, Activity,
  CircleCheck, UserCog,
  LayoutDashboard, AudioWaveform, Bot, Workflow, GitMerge, Layers, Library, FlaskConical,
} from 'lucide-react';
import type { PageKey } from '../types';
import { StatusBadge, DemoBadge } from '../components/common';
import { RUN_RECORDS } from '../data/misc';
import { useApp } from '../store/AppContext';
import './tianquan/tianquan.css';
import './opsShell.css';

/* ═══ 系统管理（沉浸式壳 · theme-lab 双主题，经 opsShell 覆写旧 tailwind 色板）═══ */
const NAV: { label: string; items: { key: PageKey; name: string; icon: typeof LayoutDashboard }[] }[] = [
  { label: '总览', items: [{ key: 'dashboard', name: '态势指挥大屏', icon: LayoutDashboard }] },
  { label: '智能协同', items: [
    { key: 'tianquan', name: '天权助手', icon: AudioWaveform },
    { key: 'agents', name: '智能体广场', icon: Bot },
    { key: 'skills', name: 'Skill 中心', icon: Workflow },
  ] },
  { label: '数据与多模态', items: [
    { key: 'datafusion', name: '数据融合中心', icon: GitMerge },
    { key: 'multimodal', name: '多模态中心', icon: Layers },
    { key: 'knowledge', name: '知识库', icon: Library },
  ] },
  { label: '运营管理', items: [
    { key: 'evaluation', name: '评测与进化', icon: FlaskConical },
    { key: 'models', name: '模型与工具', icon: Cpu },
    { key: 'admin', name: '系统管理', icon: Settings },
  ] },
];

const USERS = [
  { name: '张警官', dept: '北京市公安局某业务部门', role: '业务人员', status: '在线', perms: '任务发起 / 结果确认 / 报告导出' },
  { name: '李警官', dept: '北京市公安局某办案单位', role: '业务人员', status: '在线', perms: '任务发起 / 结果确认' },
  { name: '王警官', dept: '北京市公安局某派出所', role: '业务人员', status: '离线', perms: '任务发起 / 结果查看' },
  { name: '刘工', dept: '科技信息化部门', role: '研发人员', status: '在线', perms: '智能体研发（AI 研发）/ 智能体发布 / Skill 配置' },
  { name: '赵主任', dept: '业务管理岗位', role: '管理员', status: '在线', perms: '全部权限 / 用户管理 / 平台配置' },
];

const PERM_MATRIX = [
  { mod: '智能体广场', biz: '使用', dev: '使用/配置', admin: '✓' },
  { mod: 'Skill 中心', biz: '查看', dev: '查看/配置', admin: '✓' },
  { mod: '数据融合中心', biz: '查看', dev: '配置', admin: '✓' },
  { mod: '多模态中心', biz: '上传/查看', dev: '配置', admin: '✓' },
  { mod: '评测与进化', biz: '反馈', dev: '查看', admin: '✓' },
  { mod: '系统管理', biz: '—', dev: '—', admin: '✓' },
];

export default function SystemAdmin() {
  const { page, setPage } = useApp();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  useEffect(() => { localStorage.setItem('tqa.theme', theme); }, [theme]);
  const [tab, setTab] = useState<'users' | 'perms' | 'logs' | 'status' | 'about'>('users');

  return (
    <div className="tqa-root sadm-root" data-theme={theme}>
      {/* ═══ 顶栏 ═══ */}
      <div className="tqa-bar">
        <span className="tqa-tt">系统管理</span>
        <button className={`tqa-tb${theme === 't1' ? ' active' : ''}`} data-t="t1" onClick={() => setTheme('t1')}>
          <i style={{ background: '#4D6BFE' }} />曜石·蓝焰
        </button>
        <button className={`tqa-tb${theme === 't3' ? ' active' : ''}`} data-t="t3" onClick={() => setTheme('t3')}>
          <i style={{ background: '#DCE9FA' }} />晨雾·琉白
        </button>
        <span style={{ flex: 1 }} />
        <span className="tqa-tb" style={{ cursor: 'default' }}>演示环境 · 数据均为本地模拟</span>
      </div>

      {/* ═══ 动态侧栏 ═══ */}
      <nav className="tqa-sbar">
        <div className="tqa-sb-logo">权</div>
        {NAV.map((g) => (
          <div key={g.label}>
            <div className="tqa-sb-g">{g.label}</div>
            {g.items.map((it) => (
              <button key={it.key} className={`tqa-sb-i${page === it.key ? ' on' : ''}`} onClick={() => setPage(it.key)}>
                <span className="ic"><it.icon size={16} strokeWidth={1.8} /></span>
                <span className="st">{it.name}</span>
              </button>
            ))}
          </div>
        ))}
        <div className="tqa-sb-ft">DEMO · 演示环境<br />数据均为本地模拟</div>
      </nav>

      <div className="sadm-body scrollbar-thin">
      <div className="mx-auto max-w-[1200px] space-y-4">
        <div className="card flex gap-1 p-1.5">
          {([
            ['users', '用户与角色', Users],
            ['perms', '权限矩阵', ShieldCheck],
            ['logs', '操作日志', ScrollText],
            ['status', '系统状态', Server],
            ['about', '关于', Info],
          ] as const).map(([k, l, Ic]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-[12.5px] font-semibold transition ${
                tab === k ? 'bg-primary-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'
              }`}
            >
              <Ic size={14} /> {l}
            </button>
          ))}
        </div>

        <div className="card min-h-[400px] p-5">
          {tab === 'users' && (
            <>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-[14px] font-bold text-slate-800">
                  <Users size={15} className="text-primary-600" /> 平台用户（模拟）
                </h2>
                <DemoBadge />
              </div>
              <table className="w-full text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-slate-100 text-[11.5px] text-slate-400">
                    <th className="pb-2 pr-3 font-medium">用户</th>
                    <th className="pb-2 pr-3 font-medium">部门</th>
                    <th className="pb-2 pr-3 font-medium">角色</th>
                    <th className="pb-2 pr-3 font-medium">权限范围</th>
                    <th className="pb-2 font-medium">状态</th>
                  </tr>
                </thead>
                <tbody>
                  {USERS.map((u) => (
                    <tr key={u.name} className="border-b border-slate-50 hover:bg-slate-50/60">
                      <td className="py-2.5 pr-3">
                        <span className="flex items-center gap-2 font-semibold text-slate-700">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-100 text-[10px] font-bold text-primary-700">
                            {u.name.slice(0, 1)}
                          </span>
                          {u.name}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-500">{u.dept}</td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge tone={u.role === '管理员' ? 'violet' : u.role === '研发人员' ? 'blue' : 'gray'}>
                          <UserCog size={10} className="mr-0.5" /> {u.role}
                        </StatusBadge>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-500">{u.perms}</td>
                      <td className="py-2.5">
                        <StatusBadge tone={u.status === '在线' ? 'green' : 'gray'} dot>{u.status}</StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-2.5 text-[11.5px] leading-5 text-slate-400">
                演示环境使用模拟账号，未接入真实身份认证（IAM / 统一门户 / UKey 均为占位说明）。
              </div>
            </>
          )}

          {tab === 'perms' && (
            <>
              <h2 className="mb-3 flex items-center gap-1.5 text-[14px] font-bold text-slate-800">
                <ShieldCheck size={15} className="text-primary-600" /> 角色权限矩阵（模拟）
              </h2>
              <table className="w-full text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-slate-100 text-[11.5px] text-slate-400">
                    <th className="pb-2 pr-3 font-medium">功能模块</th>
                    <th className="pb-2 pr-3 font-medium">业务人员</th>
                    <th className="pb-2 pr-3 font-medium">研发人员</th>
                    <th className="pb-2 font-medium">管理员</th>
                  </tr>
                </thead>
                <tbody>
                  {PERM_MATRIX.map((p) => (
                    <tr key={p.mod} className="border-b border-slate-50 hover:bg-slate-50/60">
                      <td className="py-2.5 pr-3 font-medium text-slate-700">{p.mod}</td>
                      {[p.biz, p.dev, p.admin].map((v, i) => (
                        <td key={i} className={`py-2.5 pr-3 ${i === 2 ? '' : ''}`}>
                          <span className={v === '—' ? 'text-slate-300' : v === '✓' ? 'font-semibold text-emerald-600' : 'rounded bg-primary-50 px-1.5 py-0.5 text-[11px] font-medium text-primary-600'}>
                            {v}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {tab === 'logs' && (
            <>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-[14px] font-bold text-slate-800">
                  <ScrollText size={15} className="text-primary-600" /> Agent 运行日志（{RUN_RECORDS.length} 条 · 模拟）
                </h2>
                <DemoBadge />
              </div>
              <div className="scrollbar-thin max-h-[480px] overflow-y-auto">
                <table className="w-full text-left text-[12px]">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b border-slate-100 text-[11px] text-slate-400">
                      <th className="pb-2 pr-3 font-medium">记录号</th>
                      <th className="pb-2 pr-3 font-medium">时间</th>
                      <th className="pb-2 pr-3 font-medium">Agent</th>
                      <th className="pb-2 pr-3 font-medium">任务</th>
                      <th className="pb-2 pr-3 font-medium">Skill</th>
                      <th className="pb-2 pr-3 font-medium">耗时</th>
                      <th className="pb-2 font-medium">状态</th>
                    </tr>
                  </thead>
                  <tbody>
                    {RUN_RECORDS.map((r) => (
                      <tr key={r.id} className="border-b border-slate-50 hover:bg-slate-50/60">
                        <td className="py-1.5 pr-3 font-mono text-[11px] text-slate-400">{r.id}</td>
                        <td className="py-1.5 pr-3 text-slate-400">{r.time}</td>
                        <td className="py-1.5 pr-3 font-medium text-slate-600">{r.agentId}</td>
                        <td className="py-1.5 pr-3 text-slate-500">{r.task}</td>
                        <td className="py-1.5 pr-3 text-slate-500">{r.skill}</td>
                        <td className="py-1.5 pr-3 tabular-nums text-slate-500">{r.duration}</td>
                        <td className="py-1.5">
                          <StatusBadge tone={r.status === '成功' ? 'green' : r.status === '重试' ? 'amber' : 'red'}>{r.status}</StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {tab === 'status' && (
            <>
              <h2 className="mb-3 flex items-center gap-1.5 text-[14px] font-bold text-slate-800">
                <Server size={15} className="text-primary-600" /> 系统状态（模拟）
              </h2>
              <div className="mb-4 grid grid-cols-3 gap-3">
                {[
                  { icon: Cpu, label: 'CPU 使用率', val: 32, txt: '32%' },
                  { icon: Activity, label: '内存使用率', val: 58, txt: '58%' },
                  { icon: HardDrive, label: '存储使用率', val: 41, txt: '41%' },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl border border-slate-100 px-4 py-3.5">
                    <div className="flex items-center gap-2 text-[12px] font-semibold text-slate-600">
                      <s.icon size={14} className="text-primary-500" /> {s.label}
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full ${s.val > 70 ? 'bg-amber-500' : 'bg-primary-500'}`} style={{ width: `${s.val}%` }} />
                    </div>
                    <div className="mt-1 text-right text-[11px] tabular-nums text-slate-400">{s.txt}</div>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                {[
                  ['协同调度引擎（AutoClaw）', '12 个任务并行中 · 队列等待 1'],
                  ['模型推理服务（GLM-5.3 / GLM-5.4）', '平均延迟 420ms · 无降级'],
                  ['DFE 统一数据空间', '10 个数据源在线 · 今日查询 2,846 次'],
                  ['Skill 运行时', '今日调用 853 次 · 失败 3 次（已重试）'],
                  ['知识检索服务（Embedding-3 + Rerank-2）', 'P95 延迟 480ms'],
                  ['Zcode 研发沙箱', '空闲 · 最近构建 09:12 成功'],
                ].map(([k, d]) => (
                  <div key={k} className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-2.5">
                    <div>
                      <div className="text-[12.5px] font-semibold text-slate-700">{k}</div>
                      <div className="text-[11px] text-slate-400">{d}</div>
                    </div>
                    <span className="flex items-center gap-1 text-[11.5px] font-medium text-emerald-600">
                      <CircleCheck size={14} /> 正常
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'about' && (
            <div className="mx-auto max-w-lg py-8 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-700 to-primary-500 text-white shadow-lg shadow-primary-200">
                <Settings size={26} />
              </div>
              <h2 className="mt-4 text-[18px] font-bold text-slate-800">北京公安多智能体协同平台</h2>
              <p className="mt-1 text-[12.5px] text-slate-400">Demo v1.0 · 方案汇报演示版 · 2026-09-18</p>
              <div className="mt-5 space-y-2 rounded-2xl border border-slate-100 bg-slate-50/60 p-5 text-left text-[12.5px] leading-6 text-slate-600">
                <div className="font-bold text-slate-700">⚠️ 演示环境声明</div>
                <p>1. 本系统为<b>高保真交互演示 Demo</b>，全部用户、警情、案件、数据库、文档、视频、音频、智能体执行过程与查询结果均为本地 Mock 数据。</p>
                <p>2. 未连接任何真实公安业务系统、真实数据库与真实模型接口；不采集、不存储、不处理任何真实警务数据或个人隐私信息。</p>
                <p>3. 界面中的"模拟/演示数据"标注用于提醒演示边界；正式落地需按规范完成安全测评与数据接入。</p>
                <p className="text-slate-400">技术栈：React + TypeScript + Tailwind CSS + Lucide + Recharts + React Flow</p>
              </div>
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
