import { useEffect, useRef, useState } from 'react';
import {
  Library, Search, FileText, Database, ArrowRight, Sparkles, Send, Bot, CheckCircle2,
  Loader2, ChevronRight, BookOpen, Scale, Compass, FolderOpen, Clock, Zap,
} from 'lucide-react';
import { KB_LIST, KNOWLEDGE_DOCS } from '../data/misc';
import { MOCK_ALERTS, ALERT_TREND_30D } from '../data/policeRecords';
import { AgentAvatar, StatusBadge, DemoBadge, StatTile } from '../components/common';
import { useApp } from '../store/AppContext';
import { plainText, QA_SYSTEM_PROMPT } from '../llm/zhipuClient';
import { chatLogged } from '../llm/llmService';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const KB_ICONS: Record<string, typeof Library> = { scale: Scale, book: BookOpen, compass: Compass, folder: FolderOpen, file: FileText };

/* ============ Agentic Search 执行链 ============ */
const CHAIN: { agent: string; label: string }[] = [
  { agent: 'master', label: '识别问题' },
  { agent: 'master', label: '拆解查询' },
  { agent: 'data', label: '查询警情库' },
  { agent: 'data', label: '统计分析' },
  { agent: 'data', label: '趋势分析' },
  { agent: 'data', label: '图表生成' },
  { agent: 'report', label: '组织答案' },
];

const QUESTIONS = [
  '最近一个月海淀区警情有什么变化？',
  '近30天全市警情趋势如何？',
  '重复报警较多的区域有哪些？',
];

export default function KnowledgeBase() {
  const [tab, setTab] = useState<'kb' | 'qa'>('kb');
  return (
    <div className="scrollbar-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-[1440px] space-y-4 p-5">
        <div className="card flex gap-1 p-1.5">
          {([['kb', '知识库', Library], ['qa', '智能问答 · Agentic Search', Sparkles]] as const).map(([k, l, Ic]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-[13.5px] font-semibold transition ${
                tab === k ? 'bg-primary-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'
              }`}
            >
              <Ic size={16} /> {l}
            </button>
          ))}
        </div>
        {tab === 'kb' ? <KbTab /> : <QaTab />}
      </div>
    </div>
  );
}

/* ================= 知识库 Tab ================= */
function KbTab() {
  const [q, setQ] = useState('');
  const docs = KNOWLEDGE_DOCS.filter((d) => !q || d.title.includes(q) || d.kb.includes(q));

  return (
    <>
      <div className="grid grid-cols-5 gap-3">
        {KB_LIST.map((kb) => {
          const Icon = KB_ICONS[kb.icon] ?? Library;
          return (
            <div key={kb.id} className="card card-hover p-4">
              <div className="flex items-center gap-2.5">
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${kb.color} text-white`}>
                  <Icon size={18} />
                </span>
                <div>
                  <div className="text-[13.5px] font-bold text-slate-800">{kb.name}</div>
                  <div className="text-[10.5px] text-slate-400">更新于 {kb.updated}</div>
                </div>
              </div>
              <p className="mt-2 line-clamp-2 min-h-[32px] text-[11.5px] leading-4 text-slate-500">{kb.desc}</p>
              <div className="mt-2 flex items-center justify-between border-t border-slate-50 pt-2 text-[10.5px] text-slate-400">
                <span>{kb.docs} 篇文档</span>
                <span>{kb.chunks.toLocaleString()} 切片</span>
                <StatusBadge tone="green" dot>已向量化</StatusBadge>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-4 gap-3">
        <StatTile icon={Library} label="知识库总量" value="5,220 篇" sub="含法规/规范/指南/案例" tone="blue" />
        <StatTile icon={Database} label="知识切片" value="223,480 条" sub="全部完成向量化" tone="violet" />
        <StatTile icon={Zap} label="今日检索" value="1,286 次" sub="Rerank 精排后命中率 91%" tone="amber" />
        <StatTile icon={Clock} label="平均检索耗时" value="0.42 秒" sub="语义检索 + 重排序" tone="green" />
      </div>

      <div className="card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[14px] font-bold text-slate-800">知识文档（模拟）</h2>
          <div className="flex items-center gap-2">
            <DemoBadge />
            <div className="relative w-64">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索知识文档…" className="inp py-1.5 pl-8 text-xs" />
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-slate-100 text-[11.5px] text-slate-400">
                <th className="pb-2 pr-3 font-medium">文档标题</th>
                <th className="pb-2 pr-3 font-medium">所属知识库</th>
                <th className="pb-2 pr-3 font-medium">类型</th>
                <th className="pb-2 pr-3 font-medium">切片数</th>
                <th className="pb-2 pr-3 font-medium">更新时间</th>
                <th className="pb-2 font-medium">状态</th>
              </tr>
            </thead>
            <tbody>
              {docs.slice(0, 12).map((d) => (
                <tr key={d.id} className="border-b border-slate-50 hover:bg-slate-50/60">
                  <td className="py-2 pr-3">
                    <span className="flex items-center gap-1.5 font-medium text-slate-700">
                      <FileText size={12} className="text-slate-400" /> {d.title}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-slate-500">{d.kb}</td>
                  <td className="py-2 pr-3 text-slate-500">{d.type}</td>
                  <td className="py-2 pr-3 tabular-nums text-slate-500">{d.chunks}</td>
                  <td className="py-2 pr-3 text-slate-400">{d.date}</td>
                  <td className="py-2">
                    <StatusBadge tone={d.status === '已入库' ? 'green' : 'blue'} dot pulse={d.status !== '已入库'}>{d.status}</StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-2.5 text-[11.5px] leading-5 text-slate-400">
          <Bot size={14} className="shrink-0 text-primary-500" />
          知识管理助手会持续将新入库材料转化为知识资产：解析 → 抽取 → 分类 → 去重 → 切片 → 向量化入库，并定期执行质量检查。
        </div>
      </div>
    </>
  );
}

/* ================= 智能问答 Tab（Agentic Search） ================= */
function QaTab() {
  const { agents, apiReady, apiConfig, pushModelLog } = useApp();
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [step, setStep] = useState(-1);
  const [qIdx, setQIdx] = useState(0);
  const [realAnswer, setRealAnswer] = useState<{ q: string; text: string; model: string; web: boolean; error?: boolean } | null>(null);
  const timer = useRef<number | null>(null);

  const ask = (i: number) => {
    setQIdx(i);
    if (timer.current) window.clearInterval(timer.current);
    setPhase('running');
    setStep(0);
    setRealAnswer(null);

    /* 演示开关关闭且已配置 Key：真实调用智谱大模型（可带联网搜索工具） */
    if (apiReady && apiConfig) {
      const q = QUESTIONS[i];
      let s = 0;
      timer.current = window.setInterval(() => {
        s += 1;
        if (s >= CHAIN.length) {
          setStep(CHAIN.length);
          if (timer.current) window.clearInterval(timer.current);
        } else {
          setStep(s);
        }
      }, 520);
      chatLogged(apiConfig, {
        messages: [
          { role: 'system', content: QA_SYSTEM_PROMPT },
          { role: 'user', content: q },
        ],
        useWebSearch: true,
      }, { module: '知识库问答', log: pushModelLog })
        .then((r) => {
          setRealAnswer({ q, text: plainText(r.content), model: r.model, web: apiConfig.webSearch });
          setStep(CHAIN.length);
          setPhase('done');
          if (timer.current) window.clearInterval(timer.current);
        })
        .catch((e: unknown) => {
          setRealAnswer({
            q, model: apiConfig.chatModel, web: false, error: true,
            text: `真实调用失败：${e instanceof Error ? e.message : String(e)}\n\n请检查右上角「API 配置」，或打开演示开关查看内置演示答案。`,
          });
          setStep(CHAIN.length);
          setPhase('done');
          if (timer.current) window.clearInterval(timer.current);
        });
      return;
    }

    /* 演示模式：内置剧本 */
    let s = 0;
    timer.current = window.setInterval(() => {
      s += 1;
      if (s >= CHAIN.length) {
        setStep(CHAIN.length);
        setPhase('done');
        if (timer.current) window.clearInterval(timer.current);
      } else {
        setStep(s);
      }
    }, 620);
  };

  useEffect(() => () => { if (timer.current) window.clearInterval(timer.current); }, []);

  const hdAlerts = MOCK_ALERTS.filter((a) => a.district === '海淀区').length;

  return (
    <>
      {/* 传统 vs 现在 */}
      <div className="card grid grid-cols-2 gap-4 p-4">
        <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3.5">
          <div className="mb-2 text-[12px] font-bold text-slate-400">传统方式</div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-400">
            {['经验判断', '手工检索', '多系统切换', '人工汇总分析'].map((t, i) => (
              <span key={t} className="flex items-center gap-1.5">
                {i > 0 && <ArrowRight size={11} className="text-slate-300" />}
                <span className="rounded-lg bg-white px-2 py-1 ring-1 ring-slate-200">{t}</span>
              </span>
            ))}
            <span className="ml-1 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium">耗时数小时</span>
          </div>
        </div>
        <div className="rounded-xl border border-primary-100 bg-primary-50/50 p-3.5">
          <div className="mb-2 flex items-center gap-1 text-[12px] font-bold text-primary-700">
            <Sparkles size={12} /> Agentic Search
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-primary-700">
            {['提问', 'Agent 理解', '自动拆解', '数据查询', '多 Agent 分析', '结果生成'].map((t, i) => (
              <span key={t} className="flex items-center gap-1.5">
                {i > 0 && <ArrowRight size={11} className="text-primary-300" />}
                <span className="rounded-lg bg-white px-2 py-1 ring-1 ring-primary-200">{t}</span>
              </span>
            ))}
            <span className="ml-1 rounded bg-primary-600 px-1.5 py-0.5 text-[10px] font-medium text-white">分钟级</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* 提问与执行链 */}
        <div className="card col-span-5 p-4">
          <h2 className="mb-3 flex items-center gap-1.5 text-[14px] font-bold text-slate-800">
            <Send size={14} className="text-primary-600" /> 提问
          </h2>
          <div className="space-y-1.5">
            {QUESTIONS.map((qq, i) => (
              <button
                key={qq}
                onClick={() => ask(i)}
                disabled={phase === 'running'}
                className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-[12.5px] transition disabled:opacity-60 ${
                  qIdx === i && phase !== 'idle'
                    ? 'border-primary-300 bg-primary-50 text-primary-800'
                    : 'border-slate-200 text-slate-600 hover:border-primary-200 hover:bg-primary-50/30'
                }`}
              >
                <Sparkles size={13} className="shrink-0 text-primary-500" /> {qq}
                {phase === 'running' && qIdx === i && <Loader2 size={13} className="ml-auto animate-spin text-primary-600" />}
              </button>
            ))}
          </div>

          {/* 执行链 */}
          {phase !== 'idle' && (
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-semibold text-slate-600">Agentic 执行链</span>
                <StatusBadge tone={phase === 'done' ? 'green' : 'blue'} dot pulse={phase === 'running'}>
                  {phase === 'done' ? '完成' : '执行中'}
                </StatusBadge>
              </div>
              <div className="space-y-1">
                {CHAIN.map((c, i) => {
                  const st = phase === 'done' || i < step ? 'done' : i === step ? 'running' : 'pending';
                  const ag = agents.find((a) => a.id === c.agent)!;
                  return (
                    <div
                      key={c.label}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 transition-colors ${
                        st === 'running' ? 'border-primary-300 bg-primary-50/60' : st === 'done' ? 'border-emerald-100 bg-emerald-50/30' : 'border-slate-100'
                      }`}
                    >
                      <AgentAvatar agent={ag} size={22} />
                      <span className={`text-[12px] font-medium ${st === 'pending' ? 'text-slate-400' : 'text-slate-700'}`}>{c.label}</span>
                      <span className="ml-auto text-[10px] text-slate-400">{ag.short}</span>
                      {st === 'done' && <CheckCircle2 size={13} className="text-emerald-500" />}
                      {st === 'running' && <Loader2 size={13} className="animate-spin text-primary-600" />}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 答案 */}
        <div className="col-span-7">
          {phase === 'done' && realAnswer ? (
            <div className="card animate-msg-in p-5">
              <div className="mb-3 flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-[11.5px] text-slate-400">
                    <CheckCircle2 size={13} className={realAnswer.error ? 'text-red-400' : 'text-emerald-500'} />
                    已生成 · {new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })} · 模型实际输出
                  </div>
                  <h2 className="mt-1 text-[15.5px] font-bold leading-6 text-slate-800">{realAnswer.q}</h2>
                </div>
                <span className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${realAnswer.error ? 'border-red-200 bg-red-50 text-red-500' : 'border-amber-200 bg-amber-50 text-amber-600'}`}>
                  真实调用 · {realAnswer.model}
                </span>
              </div>
              <div className={`rounded-xl border px-4 py-3 text-[13px] leading-6 whitespace-pre-wrap ${realAnswer.error ? 'border-red-100 bg-red-50/40 text-red-600' : 'border-primary-100 bg-primary-50/30 text-slate-700'}`}>
                {realAnswer.text}
              </div>
              {!realAnswer.error && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                  <span>数据来源：</span>
                  {realAnswer.web && <StatusBadge tone="green">联网搜索工具 web_search</StatusBadge>}
                  <StatusBadge tone="blue">智谱 GLM 大模型</StatusBadge>
                  <span className="ml-auto">生成时间 {new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })} · 模型输出未经人工核验</span>
                </div>
              )}
            </div>
          ) : phase === 'done' ? (
            <div className="card animate-msg-in p-5">
              <div className="mb-3 flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-[11.5px] text-slate-400">
                    <CheckCircle2 size={13} className="text-emerald-500" /> 已生成 · 2026-09-18 09:41
                  </div>
                  <h2 className="mt-1 text-[15.5px] font-bold leading-6 text-slate-800">{QUESTIONS[qIdx]}</h2>
                </div>
                <DemoBadge />
              </div>

              {/* 一句话结论 */}
              <div className="mb-3 rounded-xl border border-primary-100 bg-gradient-to-r from-primary-50 to-white px-4 py-3">
                <div className="mb-1 flex items-center gap-1 text-[11px] font-bold text-primary-600">一句话结论</div>
                <p className="text-[13.5px] font-semibold leading-6 text-slate-700">
                  {qIdx === 0
                    ? '近一个月海淀区警情总量稳中有升（+8.2%），纠纷类占比最高，9 月 10 日出现一次异常峰值，已回归正常水平（演示数据）。'
                    : qIdx === 1
                      ? '近 30 天全市警情总量上升 9.4%，9 月 10 日为异常峰值日（环比 +42%），主要由纠纷类警情贡献；侵财类缓慢下降（演示数据）。'
                      : '重复报警主要集中在 3 个片区：中关村大街沿线、望京某小区、方庄某市场，多为邻里纠纷与噪音扰序类（演示数据）。'}
                </p>
              </div>

              {/* 数据 */}
              <div className="mb-3 grid grid-cols-4 gap-2">
                {[
                  ['涉及警情', qIdx === 0 ? `${hdAlerts * 4} 条` : '1,842 条'],
                  ['时间范围', '近 30 天'],
                  ['主要类型', '纠纷类 31%'],
                  ['异常峰值', '09-10（+42%）'],
                ].map(([l, v]) => (
                  <div key={l} className="rounded-lg bg-slate-50 px-3 py-2 text-center">
                    <div className="text-[14.5px] font-bold tabular-nums text-primary-700">{v}</div>
                    <div className="text-[10.5px] text-slate-400">{l}</div>
                  </div>
                ))}
              </div>

              {/* 图表 */}
              <div className="mb-3 rounded-xl border border-slate-100 p-2">
                <div className="px-2 pt-1.5 text-[12px] font-semibold text-slate-600">
                  {qIdx === 0 ? '海淀区近 30 天警情趋势' : '全市近 30 天警情趋势'}
                </div>
                <div style={{ width: '100%', height: 190 }}>
                  <ResponsiveContainer>
                    <LineChart data={ALERT_TREND_30D} margin={{ top: 8, right: 18, bottom: 0, left: -8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#94A3B8' }} interval={4} />
                      <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E2E8F0' }} />
                      <Line type="monotone" dataKey="警情量" stroke="#1D52CE" strokeWidth={2.2} dot={false} activeDot={{ r: 4 }} />
                      <Line type="monotone" dataKey="纠纷类" stroke="#F59E0B" strokeWidth={1.6} dot={false} strokeDasharray="4 3" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* 重点变化 */}
              <div className="mb-3">
                <div className="mb-1.5 text-[12px] font-semibold text-slate-600">重点变化</div>
                <ul className="space-y-1">
                  {[
                    '9 月 10 日出现异常峰值（环比 +42%），主要集中在纠纷类警情，与当日某商圈活动相关；',
                    '侵财类警情连续 3 周下降（-14%），反诈宣传效果初步显现；',
                    '夜间（22:00-02:00）警情占比由 21% 上升至 26%，建议关注夜间扰序类警情。',
                  ].map((t) => (
                    <li key={t} className="flex items-start gap-1.5 text-[12.5px] leading-5 text-slate-600">
                      <ChevronRight size={13} className="mt-1 shrink-0 text-primary-500" /> {t}
                    </li>
                  ))}
                </ul>
              </div>

              {/* 元信息 */}
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                <span className="text-[11px] text-slate-400">数据来源：</span>
                <StatusBadge tone="green">警情库（FDE 统一数据空间）</StatusBadge>
                <span className="ml-2 text-[11px] text-slate-400">参与 Agent：</span>
                {['master', 'data', 'report'].map((id) => {
                  const a = agents.find((x) => x.id === id)!;
                  return <AgentAvatar key={id} agent={a} size={20} />;
                })}
                <span className="ml-2 text-[11px] text-slate-400">Skill 调用：</span>
                {['自然语言转查询', '趋势分析', '图表生成'].map((s) => (
                  <span key={s} className="rounded border border-primary-100 bg-primary-50 px-1.5 py-px text-[10px] font-medium text-primary-600">{s}</span>
                ))}
              </div>
            </div>
          ) : (
            <div className="card flex h-full min-h-[320px] flex-col items-center justify-center p-6 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-500">
                <Sparkles size={24} />
              </span>
              <div className="mt-3 text-[14px] font-bold text-slate-700">选择左侧问题，观看 Agentic Search 全过程</div>
              <p className="mt-1.5 max-w-md text-[12px] leading-5 text-slate-400">
                不是简单聊天，而是总控智能体组织数据研判、统计分析等多个智能体，自动拆解、查询、分析并生成带来源的答案。
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
