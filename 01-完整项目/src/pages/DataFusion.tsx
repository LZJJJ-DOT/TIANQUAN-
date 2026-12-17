import { useEffect, useRef, useState } from 'react';
import {
  Database, GitMerge, Sparkles, Play, RefreshCw, Table2, Brain, CheckCircle2,
  Loader2, Clock, CircleDot, Server, FileText, User, Car, MapPin, Video, FolderOpen,
} from 'lucide-react';
import { DB_SOURCES, FDE_PIPELINE, POLICE_EVENT_SUMMARY, dbById } from '../data/databases';
import { StatusBadge, DemoBadge } from '../components/common';
import type { DbSource, DbTable } from '../types';

export default function DataFusion() {
  const [dbId, setDbId] = useState('db-alert');
  const [tableId, setTableId] = useState('tb-alert');
  const [step, setStep] = useState(-1); // -1 待启动, 0..6 执行中, 7 完成
  const [logLines, setLogLines] = useState<string[]>([]);
  const timer = useRef<number | null>(null);

  const db = dbById(dbId) ?? DB_SOURCES[0];
  const table = db.tables.find((t) => t.id === tableId) ?? db.tables[0];

  const run = () => {
    if (timer.current) window.clearInterval(timer.current);
    setStep(0);
    setLogLines(['[FDE] 发起数据融合流程…']);
    let i = 0;
    timer.current = window.setInterval(() => {
      i += 1;
      setLogLines((ls) => [...ls, `[FDE] ${FDE_PIPELINE[i - 1]?.name ?? '统一数据空间'} 完成 (${(0.4 + i * 0.53).toFixed(2)}s)`]);
      if (i >= FDE_PIPELINE.length) {
        setStep(FDE_PIPELINE.length);
        if (timer.current) window.clearInterval(timer.current);
        setLogLines((ls) => [...ls, '[FDE] ✅ 统一数据空间已更新：10 个数据源 / 24 张表 / 186 个字段完成本体映射（演示）']);
      } else {
        setStep(i);
      }
    }, 950);
  };

  useEffect(() => {
    run();
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, []);

  const totalFields = DB_SOURCES.reduce((a, d) => a + d.tables.reduce((b, t) => b + t.fields.length, 0), 0);
  const totalTables = DB_SOURCES.reduce((a, d) => a + d.tables.length, 0);

  return (
    <div className="scrollbar-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-[1440px] space-y-4 p-5">
        {/* Banner */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-violet-600 via-primary-600 to-primary-500 px-6 py-4 text-white">
          <div className="bg-blueprint absolute inset-0 opacity-50" />
          <div className="relative flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 text-[13px] font-semibold">
                <GitMerge size={16} /> FDE · Data Fusion Engine
              </div>
              <div className="mt-1 text-[19px] font-bold">让模型理解数据库，而不仅仅查询数据库</div>
              <div className="mt-1 text-[12.5px] opacity-85">
                Schema 解析 → 字段语义理解 → 实体抽象 → 关系识别 → 本体映射 → 统一数据空间，全部结果可溯源
              </div>
            </div>
            <div className="flex gap-2.5">
              {[
                [String(DB_SOURCES.length), '模拟数据源'],
                [String(totalTables), '库表'],
                [String(totalFields), '字段语义'],
                ['1', '统一数据空间'],
              ].map(([v, l]) => (
                <div key={l} className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-center backdrop-blur">
                  <div className="text-[18px] font-bold tabular-nums">{v}</div>
                  <div className="text-[10.5px] opacity-80">{l}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-4">
          {/* ============ 左：数据源 ============ */}
          <div className="card col-span-3 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-[14px] font-bold text-slate-800">
                <Database size={15} className="text-primary-600" /> 数据源
              </h2>
              <DemoBadge />
            </div>
            <div className="space-y-1.5">
              {DB_SOURCES.map((d) => (
                <DbRow key={d.id} db={d} active={d.id === dbId} onClick={() => { setDbId(d.id); setTableId(d.tables[0].id); }} />
              ))}
            </div>
          </div>

          {/* ============ 中：FDE 过程 ============ */}
          <div className="card col-span-5 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-[14px] font-bold text-slate-800">
                <GitMerge size={15} className="text-violet-600" /> FDE 数据转换过程
              </h2>
              <button
                onClick={run}
                className="flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-[11.5px] font-semibold text-white hover:bg-violet-700"
              >
                <RefreshCw size={12} /> 重新执行融合
              </button>
            </div>

            <div className="relative space-y-0">
              {FDE_PIPELINE.map((p, i) => {
                const st = step > i ? 'done' : step === i ? 'running' : 'pending';
                return (
                  <div key={p.key}>
                    {i > 0 && (
                      <div className="ml-[17px] flex h-5 w-0.5 items-stretch">
                        <div className={`w-full rounded ${st === 'pending' ? 'bg-slate-150 bg-slate-200' : 'bg-gradient-to-b from-violet-300 to-primary-300'}`} />
                      </div>
                    )}
                    <div className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
                      st === 'running' ? 'border-primary-300 bg-primary-50/50' : st === 'done' ? 'border-emerald-100 bg-emerald-50/30' : 'border-slate-100'
                    }`}>
                      <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        st === 'done' ? 'bg-emerald-100 text-emerald-600' : st === 'running' ? 'bg-primary-600 text-white animate-pulse-ring' : 'bg-slate-100 text-slate-400'
                      }`}>
                        {st === 'done' ? <CheckCircle2 size={16} /> : st === 'running' ? <Loader2 size={15} className="animate-spin" /> : <Clock size={15} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`text-[13px] font-semibold ${st === 'pending' ? 'text-slate-400' : 'text-slate-800'}`}>{p.name}</span>
                          <span className="rounded bg-slate-100 px-1.5 py-px font-mono text-[9.5px] text-slate-400">{p.tool}</span>
                          {st === 'done' && <span className="text-[10px] text-emerald-500">{(0.4 + i * 0.53).toFixed(2)}s</span>}
                        </div>
                        <p className="mt-0.5 text-[11.5px] leading-4 text-slate-400">{p.desc}</p>
                      </div>
                      {i === FDE_PIPELINE.length - 1 && st === 'done' && <StatusBadge tone="green">统一空间就绪</StatusBadge>}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 日志 */}
            <div className="mt-3 overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
              <div className="flex items-center gap-1.5 border-b border-slate-700 px-3 py-1.5 text-[10.5px] text-slate-400">
                <CircleDot size={10} className="text-emerald-400" /> FDE 运行日志（模拟）
              </div>
              <div className="scrollbar-thin h-24 overflow-y-auto px-3 py-2 font-mono text-[10.5px] leading-[1.7] text-emerald-300/90">
                {logLines.map((l, i) => (
                  <div key={i} className="animate-fade-in">{l}</div>
                ))}
              </div>
            </div>
          </div>

          {/* ============ 右：AI 数据理解 ============ */}
          <div className="col-span-4 space-y-4">
            <div className="card p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-[14px] font-bold text-slate-800">
                  <Brain size={15} className="text-primary-600" /> AI 数据理解
                </h2>
                <StatusBadge tone="blue" dot pulse={step >= 0 && step < FDE_PIPELINE.length}>语义解析中</StatusBadge>
              </div>

              {/* 表选择 */}
              <div className="mb-2.5 flex flex-wrap gap-1">
                {db.tables.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTableId(t.id)}
                    className={`flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[11px] transition ${
                      t.id === table.id ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-slate-200 text-slate-500 hover:border-primary-200'
                    }`}
                  >
                    <Table2 size={11} /> {t.name}
                  </button>
                ))}
              </div>

              <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
                <span>{db.name} · {table.cnName} · {table.rows.toLocaleString()} 行（模拟）</span>
                <span>{table.fields.length} 个字段</span>
              </div>

              <div className="scrollbar-thin max-h-[240px] space-y-1 overflow-y-auto pr-1">
                {table.fields.map((f) => (
                  <div key={f.name} className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50/50 px-2.5 py-1.5">
                    <span className="mt-px shrink-0 rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary-700 ring-1 ring-primary-100">{f.name}</span>
                    <span className="mt-px shrink-0 font-mono text-[10px] text-slate-400">{f.type}</span>
                    <span className="flex min-w-0 flex-1 items-start gap-1 text-[11.5px] leading-4 text-slate-600">
                      <Sparkles size={10} className="mt-0.5 shrink-0 text-amber-400" /> {f.semantic}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-3 rounded-xl border border-primary-100 bg-gradient-to-r from-primary-50 to-white px-3.5 py-2.5">
                <div className="mb-1 flex items-center gap-1.5 text-[12px] font-bold text-primary-700">
                  <Brain size={13} /> 模型自动总结
                </div>
                <p className="text-[12px] leading-5 text-slate-600">
                  {table.id === 'tb-alert' ? POLICE_EVENT_SUMMARY : `该表属于${db.name}，模型已理解 ${table.fields.length} 个字段的业务含义，并建立与人员、地点、警情、案件实体的本体映射，可参与统一数据空间的跨库查询。`}
                </p>
              </div>
            </div>

            {/* 关系图 */}
            <div className="card p-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-[14px] font-bold text-slate-800">
                  <GitMerge size={15} className="text-violet-600" /> 数据关系图（本体视图）
                </h2>
                <span className="text-[10.5px] text-slate-400">实体抽象 + 关系识别结果</span>
              </div>
              <RelationGraph />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DbRow({ db, active, onClick }: { db: DbSource; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition ${
        active ? 'border-primary-300 bg-primary-50/70 shadow-sm' : 'border-transparent hover:bg-slate-50'
      }`}
    >
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${db.kind === 'structured' ? 'bg-emerald-50 text-emerald-600' : 'bg-violet-50 text-violet-600'}`}>
        <Database size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <div className={`truncate text-[12.5px] font-semibold ${active ? 'text-primary-800' : 'text-slate-700'}`}>{db.name}</div>
        <div className="truncate text-[10.5px] text-slate-400">{db.tables.length} 张表 · {db.rowsLabel} · {db.kind === 'structured' ? '结构化' : '非结构化'}</div>
      </div>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
    </button>
  );
}

/* ============ 关系图（SVG 径向图谱） ============ */
function RelationGraph() {
  const center = { x: 160, y: 118 };
  const nodes = [
    { label: '人员', icon: User, x: 160, y: 28, rel: '涉及' },
    { label: '案件', icon: FolderOpen, x: 292, y: 72, rel: '转化' },
    { label: '地点', icon: MapPin, x: 292, y: 164, rel: '发生于' },
    { label: '车辆', icon: Car, x: 160, y: 208, rel: '关联' },
    { label: '文档', icon: FileText, x: 28, y: 164, rel: '印证' },
    { label: '视频', icon: Video, x: 28, y: 72, rel: '记录' },
  ];
  return (
    <svg viewBox="0 0 320 236" className="w-full">
      <defs>
        <linearGradient id="relCenter" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1A42A8" />
          <stop offset="100%" stopColor="#376DE8" />
        </linearGradient>
      </defs>
      {nodes.map((n) => (
        <g key={n.label}>
          <line x1={center.x} y1={center.y} x2={n.x} y2={n.y} stroke="#94B7F7" strokeWidth="1.4" strokeDasharray="5 4" className="edge-flow" />
          <text x={(center.x + n.x) / 2 + (n.x > center.x ? 8 : -30)} y={(center.y + n.y) / 2 - 4} fontSize="9" fill="#64748B">{n.rel}</text>
        </g>
      ))}
      {nodes.map((n) => (
        <g key={n.label}>
          <circle cx={n.x} cy={n.y} r="17" fill="white" stroke="#BFD4FB" strokeWidth="1.5" />
          <foreignObject x={n.x - 11} y={n.y - 11} width="22" height="22">
            <div className="flex h-full w-full items-center justify-center text-primary-600">
              <n.icon size={13} />
            </div>
          </foreignObject>
          <text x={n.x} y={n.y + 29} textAnchor="middle" fontSize="10.5" fill="#475569" fontWeight="600">{n.label}</text>
        </g>
      ))}
      <circle cx={center.x} cy={center.y} r="26" fill="url(#relCenter)" />
      <foreignObject x={center.x - 12} y={center.y - 12} width="24" height="24">
        <div className="flex h-full w-full items-center justify-center text-white">
          <Server size={14} />
        </div>
      </foreignObject>
      <text x={center.x} y={center.y + 40} textAnchor="middle" fontSize="11" fill="#1A42A8" fontWeight="700">警情事件</text>
    </svg>
  );
}
