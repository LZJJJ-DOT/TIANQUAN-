import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard, AudioWaveform, Bot, Workflow, GitMerge, Layers, Library,
  FlaskConical, Cpu, Settings, X, Database, Table2, Braces, Play,
  Plug, Sparkles, Boxes, Share2, AlertTriangle, UserCheck, Plus, RefreshCw,
} from 'lucide-react';
import type { PageKey } from '../../types';
import { useApp } from '../../store/AppContext';
import { DB_SOURCES, DFE_PIPELINE } from '../../data/databases';
import { TASKS_BASE } from '../../data/misc';
import LabDrawer, { loadSchema, type LabTable } from './Lab';
import ConnectWizard from './ConnectWizard';
import MappingWorkbench, { RECOMMEND, DICTS } from './MappingWorkbench';
import EntityQueue from './EntityQueue';
import GraphQuery from './GraphQuery';
import IngestStudio from './IngestStudio';
import '../tianquan/tianquan.css';
import './datafusion.css';
import './lab.css';

/* ═══ 数据融合中心 DFE（沉浸式 · theme-lab 双主题）═══
 * 数据源卡片网格（同广场/Skill 范式）+ 详情抽屉「表清单 × 字段语义标注」双栏；
 * DFE 处理管线（连接器→Schema 解析→语义理解→实体抽象→关系图谱→统一空间）；
 * 一键联查演示 → 天权助手 demo4 深链回放。数据沿用 DB_SOURCES（10 源，全 mock）。 */

const NAV: { label: string; items: { key: PageKey; name: string; icon: typeof LayoutDashboard }[] }[] = [
  { label: '总览', items: [{ key: 'dashboard', name: '态势指挥大屏', icon: LayoutDashboard }] },
  {
    label: '智能协同',
    items: [
      { key: 'tianquan', name: '天权助手', icon: AudioWaveform },
      { key: 'agents', name: '智能体广场', icon: Bot },
      { key: 'skills', name: 'Skill 中心', icon: Workflow },
    ],
  },
  {
    label: '数据与多模态',
    items: [
      { key: 'datafusion', name: '数据融合中心', icon: GitMerge },
      { key: 'multimodal', name: '多模态中心', icon: Layers },
      { key: 'knowledge', name: '知识库', icon: Library },
    ],
  },
  {
    label: '运营管理',
    items: [
      { key: 'evaluation', name: '评测与进化', icon: FlaskConical },
      { key: 'models', name: '模型与工具', icon: Cpu },
      { key: 'admin', name: '系统管理', icon: Settings },
    ],
  },
];

type TabKey = 'tables' | 'views' | 'mapping';

/* 管线节点图标 */
const PIPE_ICON: Record<string, typeof Plug> = {
  connect: Plug, schema: Braces, semantic: Sparkles, entity: Boxes, relation: Share2, space: Layers,
};

/* ═══ 一键融合（执行态）：六步推进 + 每步结果摘要（全 mock） ═══ */
const DRIFT_KEY = 'dfe.drift.v1';
const DRIFT_SRC = 'db-alert';
const FUSE_STEPS: { key: string; label: string; result: string }[] = [
  { key: 'connect', label: '连接源', result: '10/10 源在线 · CDC 2 · 直连 5 · 数仓 3 · 检出 2 项 schema 变更' },
  { key: 'schema', label: 'schema 归一', result: '比对 87 张表 · 3 条映射契约受变更影响，已冻结待重映射' },
  { key: 'semantic', label: '语义映射', result: '412 字段映射 · 业务语义覆盖率 96% · 5 库人工定稿' },
  { key: 'entity', label: '实体对齐', result: '合并 37 组跨库实体 · 统一实体 1,204 个 · 1 组待人工复核' },
  { key: 'relation', label: '关系构建', result: '构建关联 56,218 条边（人-案-车-址）' },
  { key: 'space', label: '入空间', result: '非结构化 2,318 篇向量化（文书 1,412 · 音频 596 · 视频 310）' },
];
const DFE_METRICS = [
  { label: '源在线', value: '10/10', trend: 'CDC 2 · 直连 5 · 数仓 3' },
  { label: '语义覆盖率', value: '96%', trend: '412 字段映射' },
  { label: '已对齐实体', value: '1,204', trend: '跨库合并 37 组' },
  { label: '今日查询', value: '2,846', trend: '全部经语义视图' },
];

/* 接入方式徽标（核心库 CDC 准实时，其余按建设形态 mock） */
const ACCESS_MODE: Record<string, string> = {
  'db-population': '直连 · 每日', 'db-vehicle': '直连 · 每日', 'db-alert': 'CDC · 准实时',
  'db-case': 'CDC · 准实时', 'db-person': '直连 · 每日',
};

type DbSource = (typeof DB_SOURCES)[number];
/* 物理表 → 语义视图 路由（不在表内 = 演示子集未覆盖，契约段内注明而非硬凑映射） */
const TABLE_TARGET: Record<string, string> = {
  person_info: 'person_view', household: 'person_view', population_flow: 'person_view', focus_person: 'person_view',
  vehicle_info: 'vehicle_view', vehicle_pass_record: 'vehicle_pass', checkpoint_info: 'vehicle_pass',
  police_event: 'alarm_view', dispatch_record: 'alarm_view', alert_call_log: 'alarm_view',
  case_info: 'case_view', case_progress: 'case_view', case_person_rel: 'case_person_rel',
};
/** 源抽屉「映射契约」Tab：声明式 YAML——覆盖该库全部物理表，from=物理字段 to=语义视图字段。
 *  生效目标 = 人工拍板（edits）> AI 起草（RECOMMEND）——字段映射视图与契约 YAML 同源，人拍板后自动定稿 */
function mappingYaml(db: DbSource, edits: Record<string, string>, customs: string[]): string {
  const drift = db.id === DRIFT_SRC;
  const eff = (t: string, f: string) => { const k = `${t}|${f}`; return k in edits ? edits[k] : (RECOMMEND[f] ?? ''); };
  const L: string[] = [
    '# 映射契约（声明式 · 平台解析 · 版本化可回滚 · 变更走提案审批）',
    '# 口径：source = ①源库物理表 · target = ③语义视图；②ODS 贴源层字段原样、不做翻译',
  ];
  const dictHit: string[] = [];
  for (const t of db.tables) {
    const target = TABLE_TARGET[t.name];
    const hit = t.fields.filter((f) => eff(t.name, f.name));
    L.push('');
    L.push(`source: ${db.id}.${t.name}`);
    if (!target) {
      L.push('# 未纳入语义视图演示子集（6 张视图覆盖警情/案件/人员/车辆四库），暂无映射目标');
      continue;
    }
    L.push(`target: ${target}`);
    if (hit.length === 0) {
      L.push('fields: []                             # 暂无已确认映射（关联/流水字段，待语义评审）');
    } else {
      L.push('fields:');
      for (const f of hit) {
        if (DICTS[f.name]) dictHit.push(f.name);
        const tgt = eff(t.name, f.name);
        const frozen = drift && f.name === 'bjlx';
        const tx = frozen ? ', transform: dict(alarm_type)'
          : f.name === 'xzqdm' ? ', transform: dict(admin_div_2026)'
            : DICTS[f.name] ? `, transform: dict(${f.name})` : '';
        const note = frozen
          ? '   # ⚠ 受变更影响：bjlx 已拆分为 bjlx_big ∥ bjlx_small，冻结待重映射'
          : `   # ${f.semantic}${customs.includes(tgt) ? ' · ⭐ 人工新增列（增加可查性）' : ''}`;
        L.push(`  - { from: ${f.name}, to: ${tgt}, type: ${String(f.type).toLowerCase()}${tx} }${note}`);
      }
    }
    const miss = t.fields.length - hit.length;
    if (miss > 0) L.push(`  # 未列入 ${miss} 字段：待映射 / 技术字段（时间戳、流水号等），不阻塞已映射部分`);
  }
  /* dicts 段：本库命中的码值字典（警情库 bjlx 以语义名 alarm_type 输出，与冻结行 transform 呼应） */
  if (dictHit.length || drift) {
    L.push('');
    L.push('dicts:');
    if (drift) L.push('  admin_div_2026: { 110108: 海淀区, 110105: 朝阳区, 110106: 丰台区, … }   # 行政区划码 → 标准区划');
    for (const k of dictHit) {
      const name = k === 'bjlx' ? 'alarm_type' : k;
      L.push(`  ${name}: { ${DICTS[k].map(([a, b]) => `${a}: ${b}`).join(', ')} }`);
    }
  }
  L.push('');
  L.push('quality:');
  L.push('  - row_count_reconcile: daily           # 每日行数对账，不平即熔断');
  let firstTgt = '';
  outer: for (const t of db.tables) for (const f of t.fields) {
    const v = eff(t.name, f.name);
    if (v) { firstTgt = v; break outer; }
  }
  if (firstTgt) L.push(`  - not_null: [${firstTgt}]`);
  return L.join('\n');
}

/* ═══ 源抽屉「语义视图」Tab：融合产物真实预览 ═══
 * 天权动不了原始库（只读旁路观察者）——这里展示的是该源融合进统一语义空间后的视图；
 * 点「预览数据」经 /api/lab/query 真实执行 SELECT * LIMIT 10（LIMIT 注入/脱敏/审计全生效），
 * 与「库表与语义」Tab 的物理字段表构成"融合前后"对照。 */
function SourceViews({ src }: { src: DbSource }) {
  const { setPage } = useApp();
  const [all, setAll] = useState<LabTable[]>([]);
  const [pv, setPv] = useState<Record<string, { loading: boolean; page?: number; cols?: string[]; rows?: unknown[][]; ms?: number; reqId?: string; err?: string }>>({});
  useEffect(() => { void loadSchema().then((s) => setAll(s.tables)); }, []);
  const views = (src.views ?? [])
    .map((v) => ({ ...all.find((t) => t.name === v.name), from: v.from }))
    .filter((v) => v.name) as (LabTable & { from: string })[];

  const PAGE = 20;
  const preview = async (name: string, page = 0) => {
    if (pv[name]?.loading) return;
    setPv((p) => ({ ...p, [name]: { ...p[name], loading: true } }));
    try {
      const r = await fetch('/api/lab/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql: `SELECT * FROM ${name} LIMIT ${PAGE} OFFSET ${page * PAGE}` }),
      });
      const j = (await r.json()) as { ok: boolean; error?: string; cols?: string[]; rows?: unknown[][]; ms?: number; reqId?: string };
      if (!j.ok) throw new Error(j.error ?? '执行失败');
      setPv((p) => ({ ...p, [name]: { loading: false, page, cols: j.cols, rows: j.rows, ms: j.ms, reqId: j.reqId } }));
    } catch (e) {
      setPv((p) => ({ ...p, [name]: { loading: false, err: e instanceof Error ? e.message : String(e) } }));
    }
  };

  if (src.kind === 'unstructured') {
    return (
      <div className="dfe-d-bd">
        <p className="dfe-intro">
          该源为非结构化库——融合产物不进入语义视图，而是经解析、切块后进入<b>向量空间</b>
          （文书/音频/视频 → embedding，检索走 RAG 混合检索）。结构化查询请前往结构化源或取数实验室。
        </p>
        <button className="dfe-cta wide" onClick={() => { window.location.hash = '#/multimodal'; setPage('multimodal'); }}>
          前往多模态中心 →
        </button>
      </div>
    );
  }
  return (
    <div className="dfe-d-bd dfe-views">
      {/* 三层血缘示意：源库 → ODS 贴源 → 语义视图 */}
      <div className="dfe-lineage">
        <div className="ln"><i>①</i><b>源库</b><span>{src.name} · 物理字段 · 只读旁路（天权不直查不改）</span></div>
        <div className="arr">→</div>
        <div className="ln"><i>②</i><b>ODS 贴源层</b><span>物化副本 · 字段原样 · 分析查询打这里</span></div>
        <div className="arr">→</div>
        <div className="ln hi"><i>③</i><b>语义视图</b><span>人话字段 · 映射契约编译 · 本 Tab 所在层</span></div>
      </div>
      <p className="dfe-intro">
        该源融合进统一语义空间后的视图（<b>展示的是天权侧的表，非原始库</b>）。
        点「预览数据」真实执行 <code>SELECT * LIMIT 10</code>，与「库表与语义」Tab（①层原始字段）对照即融合前后。
      </p>
      {views.length === 0 ? (
        <div className="dfe-views-none">该源的结构化视图未纳入实验室演示子集（当前子集 6 张视图覆盖警情/案件/人员/车辆四库）</div>
      ) : views.map((v) => {
        const p = pv[v.name];
        return (
          <div key={v.name} className={`dfe-view-card${p?.cols ? ' open' : ''}`}>
            <div className="hd">
              <span className="nm"><Table2 size={12} />{v.name}</span>
              <span className="cn">{v.cn} · {v.desc}</span>
              <span className="ct">{v.rows.toLocaleString()} 行</span>
              <button className="pv" disabled={p?.loading} onClick={() => void preview(v.name)}>
                {p?.loading ? '执行中…' : p?.cols ? '刷新' : '预览数据'}
              </button>
            </div>
            <div className="from">↳ 源表 <code>{v.from}</code> · 经映射契约归一（改名/类型转换/码值字典）编译为本视图</div>
            {p?.err && <div className="pverr">✗ {p.err}</div>}
            {p?.cols && (() => {
              const page = p.page ?? 0;
              const pages = Math.max(1, Math.ceil(v.rows / PAGE));
              const lo = v.rows === 0 ? 0 : page * PAGE + 1;
              const hi = Math.min(v.rows, page * PAGE + (p.rows?.length ?? 0));
              return (
                <>
                  <div className="pvmeta">
                    第 {lo}–{hi} 行 · 共 {v.rows.toLocaleString()} 行 · {p.ms}ms · SQLite 只读 · 审计 {p.reqId}
                    {' · NULL（—）= 该源字段未覆盖，合并漏项的真实样貌'}
                  </div>
                  <div className="pvtbl-wrap">
                    <table className="pvtbl">
                      <thead><tr>{p.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                      <tbody>
                        {(p.rows ?? []).map((r, i) => (
                          <tr key={i}>{r.map((v2, j) => <td key={j} className={typeof v2 === 'number' ? 'num' : ''}>{v2 === null || v2 === undefined ? '—' : typeof v2 === 'number' ? v2 : String(v2)}</td>)}</tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {pages > 1 && (
                    <div className="pvpage">
                      <button disabled={page === 0 || p.loading} onClick={() => void preview(v.name, page - 1)}>‹ 上一页</button>
                      <span>{page + 1} / {pages} 页</span>
                      <button disabled={page >= pages - 1 || p.loading} onClick={() => void preview(v.name, page + 1)}>下一页 ›</button>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        );
      })}
    </div>
  );
}

export default function DataFusionPage() {
  const { page, setPage, toast, apiReady } = useApp();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  useEffect(() => { localStorage.setItem('tqa.theme', theme); }, [theme]);

  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>('tables');
  const [curTable, setCurTable] = useState<string>('');
  /* 一键融合执行态 + 漂移拦截链 */
  const [fuse, setFuse] = useState<'idle' | 'running' | 'gate' | 'done'>('idle');
  const [fuseStep, setFuseStep] = useState(0);
  const [alignOk, setAlignOk] = useState(false);
  const [driftOpen, setDriftOpen] = useState(false);
  /* 漂移状态：无标记=2 项变更待处理（红）；'1'=提案审批中（黄）；'2'=已解决（无徽标） */
  const [driftState, setDriftState] = useState<string | null>(() => localStorage.getItem(DRIFT_KEY));

  /* ═══ 人工拍板状态（会话级：刷新即重置，适合演示） ═══
   * mapEdits：`${dbId}|${table}|${field}` → 语义目标（'' = 人工清除回待映射）
   * mapCustoms：dbId → 人工新增语义字段（增加可查性）；confirmedLibs：已定稿的库 */
  const [mapEdits, setMapEdits] = useState<Record<string, string>>({});
  const [mapCustoms, setMapCustoms] = useState<Record<string, string[]>>({});
  const [confirmedLibs, setConfirmedLibs] = useState<string[]>([]);
  const GATE_LIBS = useMemo(() => DB_SOURCES.filter((d) => d.kind === 'structured' && d.views?.length).map((d) => d.id), []);
  const gatePassed = GATE_LIBS.every((id) => confirmedLibs.includes(id));
  const gateCount = GATE_LIBS.filter((id) => confirmedLibs.includes(id)).length;
  const setEdit = (dbId: string, table: string, field: string, target: string) =>
    setMapEdits((m) => ({ ...m, [`${dbId}|${table}|${field}`]: target }));
  const addCustom = (dbId: string, table: string, field: string, name: string) => {
    setMapCustoms((c) => ({ ...c, [dbId]: [...new Set([...(c[dbId] ?? []), name])] }));
    setMapEdits((m) => ({ ...m, [`${dbId}|${table}|${field}`]: name }));
    toast(`已新增语义字段 ${name}（${field} → ${name}）——加列只增不破，定稿后进契约`, 'success');
  };
  const confirmLib = (id: string) => {
    const already = confirmedLibs.includes(id);
    const name = DB_SOURCES.find((d) => d.id === id)?.name ?? id;
    if (!already) setConfirmedLibs((cs) => [...cs, id]);
    toast(already
      ? `${name} 契约已升版（生产形态：黄金样本回归后原子发布）`
      : `${name} 映射已定稿 · 契约 v1 发布（版本化留痕）`, 'success');
  };
  const [gateOpen, setGateOpen] = useState(false);

  /* 单点跟踪脉冲：绿点 left 由 850ms 步进驱动（transition linear 同速），与节点点亮严格同步 */
  const flowRef = useRef<HTMLDivElement>(null);
  const centersRef = useRef<number[]>([]);
  const [dotX, setDotX] = useState<number | null>(null);
  const measureCenters = () => {
    const flow = flowRef.current;
    if (!flow) return;
    const fr = flow.getBoundingClientRect();
    centersRef.current = Array.from(flow.querySelectorAll<HTMLElement>(':scope > .dfe-pipe-node')).map((n) => {
      const r = n.getBoundingClientRect();
      return r.left - fr.left + r.width / 2;
    });
  };
  useEffect(() => {
    measureCenters();
    window.addEventListener('resize', measureCenters);
    return () => window.removeEventListener('resize', measureCenters);
  }, []);

  const startFuse = () => {
    measureCenters();
    setConfirmedLibs([]); /* 每轮融合重新走人工拍板（新一轮起草 = 新一轮复核） */
    setFuse('running');
    setFuseStep(0);
    setDotX(0); /* 从左缘出发，滑向节点 1 */
  };
  useEffect(() => {
    /* 大屏「DFE 一键融合」深链：#/datafusion?fuse=1 即执行（含同页仅换 hash 的场景） */
    const tryFuse = () => { if (/[?&]fuse=1/.test(window.location.hash)) startFuse(); };
    tryFuse();
    window.addEventListener('hashchange', tryFuse);
    return () => window.removeEventListener('hashchange', tryFuse);
  }, []);
  useEffect(() => {
    if (fuse !== 'running') return;
    if (fuseStep >= FUSE_STEPS.length) { setFuse('done'); return; }
    /* 人工复核卡点：第 3 步「语义映射」起草完成即暂停，等待逐库定稿（人拍板才放行） */
    if (fuseStep === 2 && !gatePassed) { setFuse('gate'); setGateOpen(true); return; }
    const t = setTimeout(() => setFuseStep((s) => s + 1), 850);
    return () => clearTimeout(t);
  }, [fuse, fuseStep, gatePassed]);
  /* 卡点放行：全部库定稿 → 自动继续（实体对齐 → 关系构建 → 入空间） */
  useEffect(() => {
    if (fuse !== 'gate' || !gatePassed) return;
    const t = setTimeout(() => {
      setFuse('running');
      toast('全部库映射已定稿 · 流程继续：实体对齐 → 关系构建 → 入空间', 'success');
    }, 900);
    return () => clearTimeout(t);
  }, [fuse, gatePassed]);
  useEffect(() => {
    if (fuse !== 'running') return;
    const c = centersRef.current;
    if (c.length) setDotX(c[Math.min(fuseStep, c.length - 1)]);
  }, [fuse, fuseStep]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && sel) { setSel(null); setCurTable(''); } };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [sel]);

  const selDb = sel ? DB_SOURCES.find((d) => d.id === sel) : null;
  const table = useMemo(() => selDb?.tables.find((t) => t.id === curTable) ?? selDb?.tables[0] ?? null, [selDb, curTable]);

  /* 产物 Tab 门控：映射契约=语义起草后（卡点起）可见；语义视图=融合完成后可见（融合前均不可见） */
  const mappingReady = fuse === 'gate' || fuse === 'done' || (fuse === 'running' && fuseStep >= 2);
  const viewsReady = fuse === 'done';
  const TABS: { key: TabKey; label: string }[] = [
    { key: 'tables', label: '库表与语义' },
    ...(mappingReady ? [{ key: 'mapping' as TabKey, label: '映射契约' }] : []),
    ...(viewsReady ? [{ key: 'views' as TabKey, label: '语义视图' }] : []),
  ];
  const effTab: TabKey = tab === 'mapping' && !mappingReady ? 'tables' : tab === 'views' && !viewsReady ? 'tables' : tab;
  /* 本库拍板状态切片（供映射工作台与契约生成器同源消费） */
  const scopedEdits = useMemo(() => {
    const p = selDb ? `${selDb.id}|` : '';
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(mapEdits)) if (k.startsWith(p)) out[k.slice(p.length)] = v;
    return out;
  }, [mapEdits, selDb]);

  const gotoTianquan = (id: string) => {
    window.location.hash = `#/tianquan?task=${id}&auto=1`;
    setPage('tianquan');
  };

  /* 取数实验室：真模型生成 SQL → 服务端沙箱 → SQLite 只读执行（apiReady 门控，无模板回退） */
  const [labOpen, setLabOpen] = useState(false);
  const openLab = () => {
    if (!apiReady) toast('实验室需要真实链路：请先在「模型与工具 → 平台接入」配置 API Key（不做模板回退）', 'info');
    setLabOpen(true);
  };

  /* ═══ C1-④ 实体复核队列（融合产物区入口） ═══ */
  const [queueOpen, setQueueOpen] = useState(false);

  /* ═══ C2-⑥ 多模态入库台 ═══ */
  const [ingestOpen, setIngestOpen] = useState(false);

  /* ═══ C1-① 接入向导 + 管线节点可点 ═══ */
  const [wizardOpen, setWizardOpen] = useState(false);
  const [localSources, setLocalSources] = useState<{ src: DbSource; badge: string }[]>([]);
  const prodRef = useRef<HTMLDivElement>(null);
  /* 节点即工作台入口：每个节点有真实去处（产物类节点按融合进度门控） */
  const openNodeWorkbench = (key: string) => {
    if (key === 'connect') return setWizardOpen(true);
    if (key === 'schema' || key === 'semantic') {
      if (!mappingReady) return toast('语义映射在融合第 3 步起草——先点击右侧「语义融合」', 'info');
      setSel('db-alert'); setTab('mapping'); return;
    }
    if (key === 'entity') {
      if (fuse !== 'done') return toast('先执行「一键融合」——实体对齐复核队列在融合产物区', 'info');
      prodRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (key === 'relation') {
      if (fuse !== 'done') return toast('先执行「一键融合」——图谱查询卡在融合产物区', 'info');
      prodRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (key === 'ontology') {
      if (!viewsReady) return toast('语义视图是融合产物——完成语义融合后开放', 'info');
      setSel('db-alert'); setTab('views'); return;
    }
    if (key === 'space') return openLab();
  };

  /* 漂移 → 生成重映射提案 → 去评测页审批（PR-0088 由评测页读同一标记呈现） */
  const makeDriftProposal = () => {
    localStorage.setItem(DRIFT_KEY, '1');
    setDriftState('1');
    setDriftOpen(false);
    toast('已生成重映射提案 PR-0088（bjlx = bjlx_big ∥ bjlx_small），前往评测与进化审批', 'success');
    window.location.hash = '#/evaluation';
    setPage('evaluation');
  };

  return (
    <div className="tqa-root dfe-root" data-theme={theme}>
      {/* ═══ 顶栏 ═══ */}
      <div className="tqa-bar">
        <span className="tqa-tt">数据融合中心</span>
        <button className={`tqa-tb${theme === 't1' ? ' active' : ''}`} data-t="t1" onClick={() => setTheme('t1')}>
          <i style={{ background: '#4D6BFE' }} />曜石·蓝焰
        </button>
        <button className={`tqa-tb${theme === 't3' ? ' active' : ''}`} data-t="t3" onClick={() => setTheme('t3')}>
          <i style={{ background: '#DCE9FA' }} />晨雾·琉白
        </button>
        <span style={{ flex: 1 }} />
        <span className="tqa-tb" style={{ cursor: 'default' }}>演示环境 · 数据均为本地模拟</span>
        <button
          className={`dfe-cta lab${apiReady ? '' : ' off'}`}
          onClick={openLab}
          title={apiReady ? '真实链路：GLM 生成 SQL → 服务端沙箱校验 → SQLite 只读执行' : '未配置 API Key——实验室不做模板回退，先在模型与工具接入'}
        >
          <FlaskConical size={12} />取数实验室{apiReady ? '' : ' · 未接入'}
        </button>
        <button className="dfe-cta ghost" onClick={() => gotoTianquan('task-demo4')}>
          <Play size={12} />四库联查演示
        </button>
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

      {/* ═══ 内容 ═══ */}
      <div className="dfe-body">
        <div className="dfe-pgh">
          <h1>数据融合中心</h1>
          <span className="sub">DFE · 让模型理解数据库，而不仅仅查询数据库</span>
          <span className="cnt">10 数据源 · {DB_SOURCES.reduce((a, d) => a + d.tables.length, 0)} 张表 · 全部已连接</span>
        </div>

        {/* 指标带 */}
        <div className="dfe-metrics">
          {DFE_METRICS.map((m) => (
            <div key={m.label} className="dfe-metric">
              <i>{m.label}</i>
              <b>{m.value}</b>
              <span>{m.trend}</span>
            </div>
          ))}
        </div>

        <div className="dfe-grid">
          {[...DB_SOURCES.map((d) => ({ src: d, badge: ACCESS_MODE[d.id] })), ...localSources.map((l) => ({ src: l.src, badge: l.badge }))].map(({ src: d, badge }) => (
            <button key={d.id} className="dfe-card" onClick={() => { setSel(d.id); setTab('tables'); setCurTable(''); }}>
              <div className="dfe-c-top">
                <span className={`dfe-c-ic ${d.kind}`}><Database size={16} strokeWidth={1.9} /></span>
                <span className="dfe-c-name">
                  <b>{d.name}{badge && <i className="dfe-am">{badge}</i>}</b>
                  <i>{d.id} · {d.rowsLabel}</i>
                </span>
                <span className={`dfe-bdg ${d.kind === 'structured' ? 'st' : 'un'}`}>{d.kind === 'structured' ? '结构化' : '非结构化'}</span>
              </div>
              <p className="dfe-c-role">{d.desc}</p>
              <div className="dfe-c-ability">
                <span>表 {d.tables.length}</span>
                <span>字段 {d.tables.reduce((a, t) => a + t.fields.length, 0)}</span>
                <span className="ok"><i className="dfe-dot" />已连接</span>
                {d.id === DRIFT_SRC && driftState !== '2' && (
                  <span
                    className={`dfe-drift${driftState === '1' ? ' amber' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (driftState === '1') { window.location.hash = '#/evaluation'; setPage('evaluation'); }
                      else setDriftOpen(true);
                    }}
                  >
                    <AlertTriangle size={10} />{driftState === '1' ? '提案审批中' : '2 项变更'}
                  </span>
                )}
                {/* 人工复核卡点：语义映射待拍板的库挂红点（点进映射契约逐库定稿） */}
                {fuse === 'gate' && GATE_LIBS.includes(d.id) && !confirmedLibs.includes(d.id) && (
                  <span className="dfe-drift" onClick={(e) => { e.stopPropagation(); setSel(d.id); setTab('mapping'); }}>
                    <AlertTriangle size={10} />映射待确认
                  </span>
                )}
              </div>
            </button>
          ))}
          {/* C1-①：接入新源入口（多模态「创建卷宗」同款虚线空卡 · 仅居中加号） */}
          <button className="dfe-card add" title="接入新数据源" onClick={() => setWizardOpen(true)}>
            <Plus size={28} strokeWidth={1.6} />
          </button>
        </div>

        {/* DFE 管线横条：idle=纯静态示意（零动画）；running=脉冲随进度逐段推进；done=定格静态 */}
        <div className={`dfe-pipe${fuse !== 'idle' ? ' exec' : ''}${fuse === 'running' ? ' running' : ''}`}>
          <div className="dfe-pipe-cap">
            DFE 处理管线 · 异构数据 → 统一语义空间
            {fuse === 'running' && <em className="run">{FUSE_STEPS[Math.min(fuseStep, FUSE_STEPS.length - 1)].label} · {Math.min(fuseStep + 1)}/{FUSE_STEPS.length}</em>}
            {fuse === 'gate' && <em className="gate">⏸ 语义映射已起草 · 等待人工确认（{gateCount}/{GATE_LIBS.length} 库）</em>}
            {fuse === 'done' && <em className="ok">融合完成 · 统一语义空间已更新</em>}
          </div>
          <div className="dfe-pipe-flow" ref={flowRef}>
            <span className="dfe-pipe-endpoint src">异构数据源</span>
            {DFE_PIPELINE.map((p, i) => {
              const I = PIPE_ICON[p.key] ?? Braces;
              const st = fuse === 'idle' ? '' : i < fuseStep ? ' fused' : i === fuseStep ? ' fusing' : ' stall';
              return (
                <Fragment key={p.key}>
                  {i > 0 && (
                    <span className={`dfe-pipe-link${fuse === 'idle' ? '' : i <= fuseStep ? ' on' : ' off'}`} />
                  )}
                  <div
                    className={`dfe-pipe-node${st}`}
                    title={`${p.desc} · 点击进入该步骤工作台`}
                    onClick={() => openNodeWorkbench(p.key)}
                  >
                    <span className="np-ic"><I size={13} /></span>
                    <b>{p.name}</b>
                    <i>{p.tool}</i>
                  </div>
                </Fragment>
              );
            })}
            <span className={`dfe-pipe-link${fuse === 'idle' ? '' : fuse === 'done' ? ' on' : ' off'}`} />
            {/* 终点=融合按钮（顶栏按钮已取消）；卡点态可点击重开拍板弹窗 */}
            <button
              className={`dfe-pipe-endpoint dst${fuse === 'running' ? ' running' : fuse === 'gate' ? ' waiting' : fuse === 'done' ? ' rerun reached' : ''}`}
              onClick={() => { if (fuse === 'gate') setGateOpen(true); else if (fuse !== 'running') startFuse(); }}
              disabled={fuse === 'running'}
              title={fuse === 'idle' ? '执行六步融合：连接 → Schema 归一 → 语义映射（人工卡点）→ 实体对齐 → 关系构建 → 入空间' : fuse === 'gate' ? '人工复核卡点：点开源卡红点逐库定稿，或点击此处重开批量定稿弹窗' : undefined}
            >
              {fuse === 'running' ? <><RefreshCw size={10} className="spin" />融合中 {Math.min(99, Math.round((fuseStep / FUSE_STEPS.length) * 100))}%</>
                : fuse === 'gate' ? <><UserCheck size={10} />等待人工确认 {gateCount}/{GATE_LIBS.length}</>
                : fuse === 'done' ? '重新融合'
                : <><Play size={10} />语义融合</>}
            </button>
            {fuse !== 'idle' && dotX != null && <span className={`dfe-pulse-dot${fuse === 'gate' ? ' paused' : ''}`} style={{ left: dotX }} />}
          </div>
          <div className="dfe-pipe-note">
            {fuse === 'idle'
              ? '点击右侧「语义融合」开始执行：六步逐步推进（连接 → Schema 归一 → 语义映射 → 实体对齐 → 关系构建 → 入空间），第 3 步设人工复核卡点'
              : fuse === 'gate'
                ? '人工复核卡点：语义映射等待拍板——点源卡红点进入「映射契约」逐库定稿（可改派/清除/新增语义列），或弹窗按 AI 建议批量定稿；全部确认后自动继续'
                : '执行态：绿色脉冲沿连线匀速滑行、穿入节点即隐（节点点亮=到达），与步进严格同步；schema 变更在第 2 步被拦截冻结'}
          </div>
          {fuse !== 'idle' && (
            <div className="dfe-fsteps">
              {FUSE_STEPS.slice(0, fuse === 'done' ? FUSE_STEPS.length : fuseStep).map((s, i) => (
                <div key={s.key} className="dfe-fstep">
                  <i>{i + 1}</i>
                  <b>{s.label}</b>
                  <span>{s.result}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 融合报告 + 融合产物（执行完成后出现） */}
        {fuse === 'done' && (
          <div ref={prodRef}>
            {/* C2-⑤ 图谱查询卡（关系构建的消费端 · 真查图遍历） */}
            <GraphQuery onNotice={(m) => toast(m, 'info')} />
            <div className="dfe-report">
              <div className="dfe-rp-cap">
                融合报告 · 第 128 期
                <span>2026-09-23 13:12 · 用时 5.1s · 演示环境（本地模拟）</span>
              </div>
              <div className="dfe-rp-stats">
                {[
                  ['87', '归一表'], ['412', '字段映射'], ['1,204', '统一实体'],
                  ['56,218', '关系边'], ['2,318', '向量条目'], ['2', 'schema 变更'],
                ].map(([v, l]) => <div key={l}><b>{v}</b><span>{l}</span></div>)}
              </div>
              <div className="dfe-rp-ops">
                <button className={`dfe-cta${apiReady ? '' : ' warn'}`} onClick={openLab}>
                  <FlaskConical size={12} />在实验室验证查询
                </button>
                <span className="note">基于本次融合的统一语义视图真实生成并执行 SQL（实验室模式 · {apiReady ? '已接入真实链路' : '未配置 API Key'}）</span>
              </div>
            </div>

            <div className="dfe-prodgrid">
              <div className="dfe-prod">
                <div className="cap"><Boxes size={12} />实体对齐<span className="n">合并 37 组</span></div>
                <div className="dfe-ent">
                  <div className="row"><i>警情库</i><b>张三</b><em>无证件号</em></div>
                  <div className="row"><i>案件库</i><b>张三</b><em>证件号尾号异常</em></div>
                  <div className="row"><i>人员库</i><b>张三</b><em>基准记录</em></div>
                  <div className="uni">→ 统一实体 <b>ENT_P_001204</b> · 置信度 0.83</div>
                  <button className={alignOk ? 'rev ok' : 'rev warn'} onClick={() => setQueueOpen(true)}>
                    <UserCheck size={12} />{alignOk ? '已复核 · 打开队列' : '复核队列 · 3 组待裁决'}
                  </button>
                </div>
              </div>
              <div className="dfe-prod">
                <div className="cap"><Share2 size={12} />关系构建<span className="n">56,218 条边</span></div>
                <div className="dfe-rel">
                  <div className="row"><b>ENT_P_001204</b><span>—报案人→</span><i>警情 A110108-0912</i></div>
                  <div className="row"><b>ENT_P_001204</b><span>—嫌疑人→</span><i>案件 A110105-0917</i></div>
                  <div className="row"><b>ENT_P_001204</b><span>—车主→</span><i>车辆 京A8····</i></div>
                  <div className="row"><b>ENT_P_001204</b><span>—同案人→</span><i>ENT_P_001187</i></div>
                </div>
                <span className="hint">四库联查即在此关联图上检索路径（跨库 join 由平台翻译）</span>
              </div>
              <div className="dfe-prod">
                <div className="cap"><Layers size={12} />入空间 · 非结构化<span className="n">2,318 篇</span></div>
                <div className="dfe-space">
                  <div className="row"><i>文书</i><b>1,412</b><span>已解析+向量化</span></div>
                  <div className="row"><i>音频</i><b>596</b><span>ASR 转写后向量化</span></div>
                  <div className="row"><i>视频</i><b>310</b><span>抽帧+事件向量化</span></div>
                </div>
                <span className="hint">只有非结构化进向量库；结构化留在语义视图供 SQL 精确查询</span>
                <button className="lnk" onClick={() => setIngestOpen(true)}>配置入库管线（入库台） →</button>
                <button className="lnk" onClick={() => { window.location.hash = '#/multimodal'; setPage('multimodal'); }}>前往多模态中心 →</button>
              </div>
            </div>

            <div className="dfe-hist">
              <div className="cap">融合历史</div>
              {[
                ['第 127 期', '09-22 02:00', '例行 · 无变更 · 5.0s'],
                ['第 126 期', '09-21 02:00', '例行 · 吸收 1 项兼容性变更（加字段）'],
                ['第 125 期', '09-20 02:00', '例行 · 实体新增 12 组'],
              ].map(([a, b, c]) => (
                <div key={a} className="row"><b>{a}</b><span>{b}</span><i>{c}</i></div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ═══ 详情抽屉（表清单 × 字段语义 双栏） ═══ */}
      <div className={`dfe-mask${sel ? ' open' : ''}`} onClick={() => { setSel(null); setCurTable(''); }} />
      {selDb && (
        <aside className={`dfe-drawer${sel ? ' open' : ''}`}>
          <header className="dfe-d-hd">
            <span className="dfe-c-ic lg"><Database size={22} strokeWidth={1.9} /></span>
            <div className="tt">
              <b>{selDb.name}</b>
              <i><span className="mt">{`${selDb.id} · ${selDb.rowsLabel} · ${selDb.tables.length} 张表 · ${selDb.kind === 'structured' ? '结构化库' : '非结构化库'}`}</span></i>
            </div>
            <button className="dfe-x" onClick={() => { setSel(null); setCurTable(''); }}><X size={15} /></button>
          </header>

          <nav className="dfe-tabs">
            {TABS.map((t) => (
              <button key={t.key} className={`dfe-tab${effTab === t.key ? ' on' : ''}`} onClick={() => setTab(t.key)}>{t.label}</button>
            ))}
          </nav>

          {effTab === 'tables' ? (
            <div className="dfe-split">
              <div className="dfe-tlist">
                <div className="dfe-tlist-cap"><Table2 size={11} />数据表</div>
                {selDb.tables.map((t) => (
                  <button key={t.id} className={`dfe-trow${table?.id === t.id ? ' active' : ''}`} onClick={() => setCurTable(t.id)}>
                    <Table2 size={12} />
                    <span className="nm">{t.name}</span>
                    <span className="ct">{(t.rows / 10000).toFixed(1)}万</span>
                  </button>
                ))}
              </div>
              <div className="dfe-tview">
                <div className="dfe-tview-bar">
                  <span className="crumb">{selDb.name} / {table?.name} · {table?.cnName}</span>
                  <span className="dfe-layer-tag">① 源库 · 物理层（融合前）</span>
                  <button onClick={() => toast(`已复制 SELECT 模板（${table?.name}，演示环境）`, 'success')}><Braces size={11} />SELECT 模板</button>
                </div>
                <div className="dfe-fields">
                  <div className="dfe-fhead">
                    <span>字段</span><span>类型</span><span>语义标注</span>
                  </div>
                  {table?.fields.map((f) => (
                    <div key={f.name} className="dfe-field">
                      <span className="fn">{f.name}</span>
                      <span className="ft">{f.type}</span>
                      <span className="fs">{f.semantic}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : effTab === 'views' ? (
            <SourceViews src={selDb} />
          ) : (
            selDb.kind === 'unstructured' ? (
              <div className="dfe-d-bd">
                <p className="dfe-intro">
                  非结构化库没有「字段映射」这回事——材料经解析（OCR / ASR / 抽帧）→ 切块 → 向量化进入<b>向量空间</b>，
                  检索走 RAG 而非 SQL。字段级映射契约请看四大结构化库（警情 / 案件 / 人口 / 车辆）。
                </p>
                <button className="dfe-cta wide" onClick={() => { window.location.hash = '#/multimodal'; setPage('multimodal'); }}>
                  前往多模态中心 →
                </button>
              </div>
            ) : (
              <MappingWorkbench
                src={selDb}
                yaml={mappingYaml(selDb, scopedEdits, mapCustoms[selDb.id] ?? [])}
                driftActive={driftState !== '2'}
                onProposal={() => { makeDriftProposal(); setSel(null); }}
                edits={scopedEdits}
                customs={mapCustoms[selDb.id] ?? []}
                libConfirmed={confirmedLibs.includes(selDb.id)}
                onEdit={(t, f, v) => setEdit(selDb.id, t, f, v)}
                onAddCustom={(t, f, n) => addCustom(selDb.id, t, f, n)}
                onConfirm={() => confirmLib(selDb.id)}
              />
            )
          )}
        </aside>
      )}

      {/* ═══ Schema 变更拦截弹窗（漂移 → diff → 重映射提案 → 评测页审批） ═══ */}
      {driftOpen && (
        <div className="tqa-modal" onClick={() => setDriftOpen(false)}>
          <div className="tqa-mbox dfe-driftbox" onClick={(e) => e.stopPropagation()}>
            <h3>Schema 变更 · 110 警情库</h3>
            <div className="ms">元数据巡检（与注册表快照比对）发现 2 项变更 · 破坏性判定 → 受影响管道已冻结，错误不会流向下游</div>
            <div className="dfe-diff">
              <div className="dl"><i>−</i><code>bjlx</code> 字段下线<span>3 条映射契约受影响</span></div>
              <div className="ins"><i>＋</i><code>bjlx_big</code> / <code>bjlx_small</code> 新增<span>报警类型（大类 / 小类）</span></div>
              <div className="wr"><i>～</i><code>dcsj</code> → <code>dtime</code> 改名<span>到场时间（派警记录） · 兼容性变更可自动吸收</span></div>
            </div>
            <div className="dfe-aff">
              受影响契约：<code>alarm_view.type ← bjlx</code> · 语义「报警类型」 · 警情趋势统计 Skill
            </div>
            <div className="tqa-mrow">
              <button className="tqa-mcancel" onClick={() => setDriftOpen(false)}>稍后处理</button>
              <button className="tqa-mok" onClick={makeDriftProposal}>生成重映射提案（bjlx = bjlx_big ∥ bjlx_small）</button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ 人工复核卡点弹窗（语义映射起草完成 → 等待逐库定稿） ═══ */}
      {gateOpen && (
        <div className="tqa-modal" onClick={() => setGateOpen(false)}>
          <div className="tqa-mbox dfe-driftbox" onClick={(e) => e.stopPropagation()}>
            <h3>人工复核卡点 · 语义映射</h3>
            <div className="ms">
              AI 已完成 5 库字段映射起草（✦AI 建议行待确认，未认领字段可人工改派 / 清除 / 新增语义列）——
              按「AI 起草、人拍板」纪律，流程在此暂停。<b>全部库定稿后自动继续</b>：实体对齐 → 关系构建 → 入空间。
            </div>
            <div className="dfe-gate-list">
              {GATE_LIBS.map((id) => {
                const d = DB_SOURCES.find((x) => x.id === id)!;
                const ok = confirmedLibs.includes(id);
                return <div key={id} className={ok ? 'ok' : ''} onClick={() => { setGateOpen(false); setSel(id); setTab('mapping'); }}><i />{d.name}{ok ? ' · 已定稿 ✓' : ' · 待确认（点击拍板）'}</div>;
              })}
            </div>
            <div className="tqa-mrow">
              <button className="tqa-mcancel" onClick={() => setGateOpen(false)}>稍后处理</button>
              <button className="tqa-mcancel" onClick={() => { setGateOpen(false); setSel('db-alert'); setTab('mapping'); }}>逐库拍板（从警情库开始）</button>
              <button
                className="tqa-mok"
                onClick={() => {
                  setConfirmedLibs(GATE_LIBS);
                  setGateOpen(false);
                  toast('已按 AI 建议批量定稿 5 库（高置信默认通过 · 生产形态为抽检）——流程即将继续', 'success');
                }}
              >
                按 AI 建议批量定稿 · 继续
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ 取数实验室 · 860px 抽屉（真实链路 NL2SQL） ═══ */}
      <LabDrawer open={labOpen} onClose={() => setLabOpen(false)} />

      {/* ═══ C2-⑥ 多模态入库台 ═══ */}
      <IngestStudio open={ingestOpen} onClose={() => setIngestOpen(false)} onDone={(m) => toast(m, 'success')} />

      {/* ═══ C1-④ 实体复核队列 · 概率匹配 + 人在环路 ═══ */}
      <EntityQueue
        open={queueOpen}
        onClose={() => setQueueOpen(false)}
        onFirstMerge={() => { setAlignOk(true); toast('张三三源记录已人工确认合并 → ENT_P_001204（薄映射表已写入）', 'success'); }}
      />

      {/* ═══ C1-① 接入向导 · 三步（只读旁路口径） ═══ */}
      <ConnectWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onDone={(src, badge) => {
          setLocalSources((ls) => [...ls, { src, badge }]);
          toast(`已接入「${src.name}」：元数据 ${src.tables.length} 表已登记，进入映射工作台完成语义标注`, 'success');
        }}
      />
    </div>
  );
}
