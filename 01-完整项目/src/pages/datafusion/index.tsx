import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard, AudioWaveform, Bot, Workflow, GitMerge, Layers, Library,
  Code2, FlaskConical, Cpu, Settings, X, Database, Table2, Braces, Play,
  Plug, Sparkles, Boxes, Share2,
} from 'lucide-react';
import type { PageKey } from '../../types';
import { useApp } from '../../store/AppContext';
import { DB_SOURCES, DFE_PIPELINE } from '../../data/databases';
import { TASKS_BASE } from '../../data/misc';
import '../tianquan/tianquan.css';
import './datafusion.css';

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
      { key: 'zcode', name: 'Zcode 智能研发', icon: Code2 },
      { key: 'evaluation', name: '评测与进化', icon: FlaskConical },
      { key: 'models', name: '模型与工具', icon: Cpu },
      { key: 'admin', name: '系统管理', icon: Settings },
    ],
  },
];

type TabKey = 'tables' | 'pipeline';
const TABS: { key: TabKey; label: string }[] = [
  { key: 'tables', label: '库表与语义' },
  { key: 'pipeline', label: 'DFE 处理管线' },
];

/* 管线节点图标 */
const PIPE_ICON: Record<string, typeof Plug> = {
  connect: Plug, schema: Braces, semantic: Sparkles, entity: Boxes, relation: Share2, space: Layers,
};

export default function DataFusionPage() {
  const { page, setPage, toast } = useApp();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  useEffect(() => { localStorage.setItem('tqa.theme', theme); }, [theme]);

  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>('tables');
  const [curTable, setCurTable] = useState<string>('');

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && sel) { setSel(null); setCurTable(''); } };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [sel]);

  const selDb = sel ? DB_SOURCES.find((d) => d.id === sel) : null;
  const table = useMemo(() => selDb?.tables.find((t) => t.id === curTable) ?? selDb?.tables[0] ?? null, [selDb, curTable]);

  const gotoTianquan = (id: string) => {
    window.location.hash = `#/tianquan?task=${id}&auto=1`;
    setPage('tianquan');
  };

  return (
    <div className="tqa-root fde-root" data-theme={theme}>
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
        <button className="fde-cta" onClick={() => gotoTianquan('task-demo4')}>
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
      <div className="fde-body">
        <div className="fde-pgh">
          <h1>数据融合中心</h1>
          <span className="sub">DFE · 让模型理解数据库，而不仅仅查询数据库</span>
          <span className="cnt">10 数据源 · {DB_SOURCES.reduce((a, d) => a + d.tables.length, 0)} 张表 · 全部已连接</span>
        </div>

        <div className="fde-grid">
          {DB_SOURCES.map((d) => (
            <button key={d.id} className="fde-card" onClick={() => { setSel(d.id); setTab('tables'); setCurTable(''); }}>
              <div className="fde-c-top">
                <span className={`fde-c-ic ${d.kind}`}><Database size={16} strokeWidth={1.9} /></span>
                <span className="fde-c-name">
                  <b>{d.name}</b>
                  <i>{d.id} · {d.rowsLabel}</i>
                </span>
                <span className={`fde-bdg ${d.kind === 'structured' ? 'st' : 'un'}`}>{d.kind === 'structured' ? '结构化' : '非结构化'}</span>
              </div>
              <p className="fde-c-role">{d.desc}</p>
              <div className="fde-c-ability">
                <span>表 {d.tables.length}</span>
                <span>字段 {d.tables.reduce((a, t) => a + t.fields.length, 0)}</span>
                <span className="ok"><i className="fde-dot" />已连接</span>
              </div>
            </button>
          ))}
        </div>

        {/* DFE 管线横条 */}
        {/* DFE 管线：编排图式单行动态流程（节点波次点亮 + 连线数据脉冲，首尾端点书签） */}
        <div className="fde-pipe">
          <div className="fde-pipe-cap">DFE 处理管线 · 异构数据 → 统一语义空间</div>
          <div className="fde-pipe-flow">
            <span className="fde-pipe-endpoint src" style={{ animationDelay: '0ms' }}>异构数据源</span>
            {DFE_PIPELINE.map((p, i) => {
              const I = PIPE_ICON[p.key] ?? Braces;
              return (
                <Fragment key={p.key}>
                  {i > 0 && (
                    <span className="fde-pipe-link" style={{ animationDelay: `${i * 90 + 60}ms` }}>
                      <i className="pl" style={{ animationDelay: `${i * 0.4}s` }} />
                    </span>
                  )}
                  <div
                    className="fde-pipe-node"
                    title={p.desc}
                    style={{ animationDelay: `${i * 90}ms, ${360 + i * 400}ms` }}
                  >
                    <span className="np-ic"><I size={13} /></span>
                    <b>{p.name}</b>
                    <i>{p.tool}</i>
                  </div>
                </Fragment>
              );
            })}
            <span className="fde-pipe-link" style={{ animationDelay: `${DFE_PIPELINE.length * 90 + 60}ms` }}>
              <i className="pl" style={{ animationDelay: `${DFE_PIPELINE.length * 0.4}s` }} />
            </span>
            <span className="fde-pipe-endpoint dst" style={{ animationDelay: `${DFE_PIPELINE.length * 90 + 120}ms` }}>统一语义空间</span>
          </div>
          <div className="fde-pipe-note">脉冲自左向右流动：每经过一个节点即点亮该处理阶段（连接器 → Schema 解析 → 语义理解 → 实体抽象 → 关系图谱 → 统一空间）</div>
        </div>
      </div>

      {/* ═══ 详情抽屉（表清单 × 字段语义 双栏） ═══ */}
      <div className={`fde-mask${sel ? ' open' : ''}`} onClick={() => { setSel(null); setCurTable(''); }} />
      {selDb && (
        <aside className={`fde-drawer${sel ? ' open' : ''}`}>
          <header className="fde-d-hd">
            <span className="fde-c-ic lg"><Database size={22} strokeWidth={1.9} /></span>
            <div className="tt">
              <b>{selDb.name}</b>
              <i><span className="mt">{`${selDb.id} · ${selDb.rowsLabel} · ${selDb.tables.length} 张表 · ${selDb.kind === 'structured' ? '结构化库' : '非结构化库'}`}</span></i>
            </div>
            <button className="fde-x" onClick={() => { setSel(null); setCurTable(''); }}><X size={15} /></button>
          </header>

          <nav className="fde-tabs">
            {TABS.map((t) => (
              <button key={t.key} className={`fde-tab${tab === t.key ? ' on' : ''}`} onClick={() => setTab(t.key)}>{t.label}</button>
            ))}
          </nav>

          {tab === 'tables' ? (
            <div className="fde-split">
              <div className="fde-tlist">
                <div className="fde-tlist-cap"><Table2 size={11} />数据表</div>
                {selDb.tables.map((t) => (
                  <button key={t.id} className={`fde-trow${table?.id === t.id ? ' active' : ''}`} onClick={() => setCurTable(t.id)}>
                    <Table2 size={12} />
                    <span className="nm">{t.name}</span>
                    <span className="ct">{(t.rows / 10000).toFixed(1)}万</span>
                  </button>
                ))}
              </div>
              <div className="fde-tview">
                <div className="fde-tview-bar">
                  <span className="crumb">{selDb.name} / {table?.name} · {table?.cnName}</span>
                  <button onClick={() => toast(`已复制 SELECT 模板（${table?.name}，演示环境）`, 'success')}><Braces size={11} />SELECT 模板</button>
                </div>
                <div className="fde-fields">
                  <div className="fde-fhead">
                    <span>字段</span><span>类型</span><span>语义标注</span>
                  </div>
                  {table?.fields.map((f) => (
                    <div key={f.name} className="fde-field">
                      <span className="fn">{f.name}</span>
                      <span className="ft">{f.type}</span>
                      <span className="fs">{f.semantic}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="fde-d-bd">
              <p className="fde-intro">
                DFE 管线将该库与其他数据源统一接入语义空间：智能体无需记忆表结构，
                只需表达业务意图（如"查近一月海淀重复警情"），主控会基于语义标注自动生成跨库查询。
              </p>
              <div className="fde-flow">
                {DFE_PIPELINE.map((p, i) => (
                  <div key={p.key} className="fde-flow-step"><i>{i + 1}</i><b>{p.name}</b><p>{p.desc}</p><span>{p.tool}</span></div>
                ))}
              </div>
              <button className="fde-cta wide" onClick={() => gotoTianquan('task-demo4')}>
                <Play size={12} />在天权助手中回放「DFE 四库联查」
              </button>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
