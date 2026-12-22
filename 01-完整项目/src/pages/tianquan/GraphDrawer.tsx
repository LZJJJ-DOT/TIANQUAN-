import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  User, ShieldCheck, ListTree, Bot, CheckCircle2, FileText, Flag, UserCheck,
  Video, BarChart3, Scale, FileSearch, Layers, Network, GitMerge, Code2, X, Crosshair, Focus,
} from 'lucide-react';
import type { FlowEdgeDef, FlowNodeDef, TaskScript } from '../../types';
import type { PanelCard, ShowMsg } from './useAssistantShow';
import { agentMeta } from './useAssistantShow';

/* ═══ 智能体编排图抽屉 ═══
 * 与进程面板/对话同源：由 script.flow(结构) + msgs(出生) + panels(存活) 派生，
 * 任务运行时实时生长；ARTEX 式分层自动布局（最长路分层 + 重心扫序）。 */

const COL_W = 320, ROW_H = 150, CARD_W = 224, CARD_H = 96, Y0 = 400;

const AGENT_ICON: Record<string, typeof Bot> = {
  video: Video, data: BarChart3, law: Scale, 'case-material': FileSearch,
  multimodal: Layers, 'case-link': Network, dfe: GitMerge, zcode: Code2, report: FileText,
};
const ID_ICON: Record<string, typeof Bot> = {
  'n-user': User, 'n-master': ShieldCheck, 'n-decompose': ListTree, 'n-verify': CheckCircle2,
  'n-summary': Flag, 'n-confirm': UserCheck,
};

interface GNode {
  id: string; label: string; sub?: string; kind: string; agentId?: string;
  x: number; y: number; born: boolean; alive: boolean; cls: string;
}
interface Pos { x: number; y: number }

/** ARTEX 式分层布局：Kahn 最长路分层（列=时间深度），层内重心扫序（借前层邻居均值） */
function layeredPos(fn: FlowNodeDef[], fe: FlowEdgeDef[]): Map<string, Pos> {
  const ids = fn.map((n) => n.id);
  const idset = new Set(ids);
  const edges = fe.filter((e) => idset.has(e.source) && idset.has(e.target));
  const out = new Map<string, string[]>();
  const rem = new Map<string, number>(ids.map((i) => [i, 0]));
  edges.forEach((e) => {
    out.set(e.source, [...(out.get(e.source) ?? []), e.target]);
    rem.set(e.target, (rem.get(e.target) ?? 0) + 1);
  });
  const layer = new Map<string, number>(ids.map((i) => [i, 0]));
  const queue = ids.filter((i) => (rem.get(i) ?? 0) === 0);
  while (queue.length) {
    const u = queue.shift()!;
    (out.get(u) ?? []).forEach((v) => {
      layer.set(v, Math.max(layer.get(v) ?? 0, (layer.get(u) ?? 0) + 1));
      rem.set(v, (rem.get(v) ?? 0) - 1);
      if (rem.get(v) === 0) queue.push(v);
    });
  }
  const layers: string[][] = [];
  ids.forEach((i) => { const l = layer.get(i) ?? 0; (layers[l] ??= []).push(i); });
  for (let li = 1; li < layers.length; li++) {
    const bc = (id: string) => {
      const nb: number[] = [];
      edges.forEach((e) => {
        if (e.target === id) {
          const si = layers[li - 1]?.indexOf(e.source);
          if (si >= 0) nb.push(si);
        }
      });
      return nb.length ? nb.reduce((a, b) => a + b, 0) / nb.length : 0;
    };
    layers[li].sort((a, b) => bc(a) - bc(b));
  }
  const pos = new Map<string, Pos>();
  layers.forEach((l, li) => l.forEach((id, i) => pos.set(id, { x: li * COL_W, y: Y0 + (i - (l.length - 1) / 2) * ROW_H })));
  return pos;
}

interface Props {
  script: TaskScript | null;
  msgs: ShowMsg[];
  panels: PanelCard[];
  chip: string;
  title: string;
}

export default function GraphDrawer({ script, msgs, panels, chip, title }: Props) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [cam, setCam] = useState({ x: 0, y: Y0 - 300, z: 0.9 });
  const [follow, setFollow] = useState(true);
  const [vp, setVp] = useState({ w: 800, h: 600 });
  const viewRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ px: number; py: number; cx: number; cy: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const closeTimer = useRef<number | null>(null);

  /* ── 节点派生 + 布局（单一 useMemo，随时间线推进重算） ── */
  const nodes = useMemo<GNode[]>(() => {
    if (!script) return [];
    const pos = layeredPos(script.flow.nodes, script.flow.edges);
    const hasDecompose = msgs.some((m) => m.cards?.some((c) => c.kind === 'decompose'));
    const hasFinal = msgs.some((m) => m.cards?.some((c) => c.kind === 'final'));
    const hasConfirm = msgs.some((m) => m.waitForConfirm || m.cards?.some((c) => c.kind === 'confirm'));
    const hasMaster = msgs.some((m) => m.agentId === 'master');
    const anyDead = panels.some((p) => p.dead);
    return script.flow.nodes.map((n) => {
      const agentId = n.id.startsWith('n-') && !ID_ICON[n.id] ? n.id.slice(2) : undefined;
      let born = false; let alive = true;
      if (n.id === 'n-user') born = msgs.length > 0;
      else if (n.id === 'n-master') born = hasMaster;
      else if (n.id === 'n-decompose') born = hasDecompose;
      else if (n.id === 'n-verify') born = anyDead;
      else if (n.id === 'n-summary') born = hasFinal;
      else if (n.id === 'n-confirm') born = hasConfirm;
      else {
        const p = panels.find((pp) => pp.key === agentId);
        born = !!p;
        alive = !!p && !p.dead;
      }
      let cls = '';
      if (born && !alive) cls = 'dead';
      if (n.id === 'n-confirm' && born) cls = chip === '已确认' ? 'ok' : chip === '已驳回' ? 'no' : 'confirm';
      const pt = pos.get(n.id) ?? { x: 0, y: Y0 };
      return { id: n.id, label: n.label, sub: n.sub, kind: n.kind ?? 'phase', agentId, x: pt.x, y: pt.y, born, alive, cls };
    });
  }, [script, msgs, panels, chip]);

  const edges = useMemo(() => {
    if (!script) return [];
    const bornMap = new Map(nodes.map((n) => [n.id, n]));
    return script.flow.edges
      .map((e) => ({ e, s: bornMap.get(e.source), t: bornMap.get(e.target) }))
      .filter((r) => r.s?.born && r.t?.born);
  }, [script, nodes]);

  const worldW = Math.max(...nodes.map((n) => n.x + CARD_W), 600) + 120;
  const worldH = Math.max(...nodes.map((n) => Math.abs(n.y - Y0)), 400) * 2 + CARD_H + 200;

  /* ── 视口尺寸 ── */
  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setVp({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setVp({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, [open]);

  const clampX = useCallback((x: number, z: number) => Math.max(-80, Math.min(x, worldW - vp.w / z + 80)), [worldW, vp.w]);
  const clampY = useCallback((y: number, z: number) => Math.max(-60, Math.min(y, worldH - vp.h / z + 60)), [worldH, vp.h]);

  /* 打开时：若已有内容 → 适配视野 */
  useEffect(() => {
    if (!open || nodes.length === 0) return;
    const born = nodes.filter((n) => n.born);
    if (born.length <= 2) return;
    const z = Math.min(1, (vp.w - 80) / Math.max(400, Math.max(...born.map((n) => n.x + CARD_W))));
    setCam({ x: 0, y: Y0 - vp.h / z / 2 + CARD_H / 2, z });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /* 跟随前沿：新生节点出现时相机向右缓动 */
  useEffect(() => {
    if (!open || !follow || dragging) return;
    const born = nodes.filter((n) => n.born);
    if (!born.length) return;
    const front = Math.max(...born.map((n) => n.x));
    const target = clampX(front + CARD_W + 60 - vp.w / cam.z, cam.z);
    if (Math.abs(target - cam.x) > 4) setCam((c) => ({ ...c, x: target }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, open, follow]);

  const fit = () => {
    const born = nodes.filter((n) => n.born);
    if (!born.length) return;
    const maxX = Math.max(...born.map((n) => n.x + CARD_W));
    const z = Math.max(0.4, Math.min(1, (vp.w - 60) / maxX));
    setCam({ x: -20, y: Y0 - vp.h / z / 2 + CARD_H / 2, z });
  };

  /* 拖拽平移（背景处） */
  const onPointerDown = (ev: React.PointerEvent) => {
    if ((ev.target as HTMLElement).closest('.tqa-gnode')) return;
    dragRef.current = { px: ev.clientX, py: ev.clientY, cx: cam.x, cy: cam.y };
    setDragging(true);
    setFollow(false);
  };
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      setCam((c) => ({ ...c, x: clampX(d.cx - (e.clientX - d.px) / c.z, c.z), y: clampY(d.cy - (e.clientY - d.py) / c.z, c.z) }));
    };
    const up = () => { dragRef.current = null; setDragging(false); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [clampX, clampY]);

  /* 滚轮缩放（光标为锚） */
  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!open) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      setCam((c) => {
        const z = Math.max(0.45, Math.min(1.35, c.z * (e.deltaY < 0 ? 1.09 : 0.92)));
        const wx = c.x + mx / c.z, wy = c.y + my / c.z;
        return { z, x: clampX(wx - mx / z, z), y: clampY(wy - my / z, z) };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [open, clampX, clampY]);

  /* Esc 关闭 */
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); setPinned(false); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  const close = () => { setOpen(false); setPinned(false); };
  const scheduleClose = (e: React.MouseEvent) => {
    if (pinned) return;
    if (e.clientX > window.innerWidth - 56) return; // 移入右缘把手/热区不算离开
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => { setOpen(false); setPinned(false); }, 260);
  };
  const cancelClose = () => { if (closeTimer.current) { window.clearTimeout(closeTimer.current); closeTimer.current = null; } };

  const bornN = nodes.filter((n) => n.born).length;

  /* 详情数据 */
  const selNode = nodes.find((n) => n.id === sel && n.born) ?? null;
  const selPanel = selNode?.agentId ? panels.find((p) => p.key === selNode.agentId) : undefined;
  const STRUCT_DESC: Record<string, string> = {
    'n-user': '任务发起人（演示数据）。语音或键入下达任务指令。',
    'n-master': '理解任务 → 拆解子任务 → 选择并邀请子智能体 → 调度与状态监控 → 结果一致性核验 → 关键节点人工确认 → 汇总输出。',
    'n-decompose': '总控将任务分解为可并行执行的子任务清单，分配给专业智能体。',
    'n-verify': '各子智能体结果交叉核验，确保结论一致性后才进入汇总。',
    'n-report': '汇总各专业智能体的分析结果，按章节模板生成报告初稿。',
    'n-summary': '结果汇总、任务档案沉淀，统计耗时/Agent/Skill/数据源。',
    'n-confirm': 'L3 级操作：涉及结论性内容的发布/归档需人工确认（确认通过 / 驳回）。',
  };

  return (
    <>
      {/* 右缘热区：hover 展开（抽屉打开时禁用指针，避免盖住抽屉右侧内容） */}
      <div
        className={`tqa-ghot${open ? ' off' : ''}`}
        onMouseEnter={() => { if (!open) { setOpen(true); setFollow(true); } }}
      />
      {/* 常驻细把手：点击固定/收起 */}
      <button
        className={`tqa-ghandle${open ? ' on' : ''}`}
        title={pinned ? '点击收起编排图' : '点击固定编排图'}
        onClick={() => { if (open && pinned) { close(); } else { setOpen(true); setPinned(true); cancelClose(); } }}
      >
        <span className="lbl">编排图</span>
      </button>

      {/* 背景虚化遮罩 */}
      <div className={`tqa-gmask${open ? ' show' : ''}`} onClick={() => { close(); setSel(null); }} />

      {/* 抽屉 */}
      <aside
        className={`tqa-gdrawer${open ? ' show' : ''}`}
        onMouseLeave={scheduleClose}
        onMouseEnter={cancelClose}
      >
        <div className="tqa-g-head">
          <span className="bt">智能体编排图</span>
          <span className="bid">{title} · {bornN}/{nodes.length} 节点</span>
          <span className="sp" />
          <button className={`tgl${follow ? ' on' : ''}`} onClick={() => setFollow((v) => !v)}><Crosshair size={11} /> 跟随</button>
          <button className="tgl" onClick={fit}><Focus size={11} /> 适配</button>
          <button className="tgl" onClick={close}><X size={11} /> 收起</button>
        </div>
        <div
          className={`tqa-g-view${dragging ? ' dragging' : ''}`}
          ref={viewRef}
          onPointerDown={onPointerDown}
        >
          {!script && <div className="tqa-g-empty">载入任务后显示编排图</div>}
          <div
            className="tqa-g-world"
            style={{
              width: worldW, height: worldH,
              transform: `translate(${-cam.x * cam.z}px, ${(-cam.y + 0) * cam.z}px) scale(${cam.z})`,
              transition: dragging ? 'none' : 'transform .65s cubic-bezier(.5,0,.2,1)',
            }}
          >
            <svg className="tqa-g-svg" width={worldW} height={worldH}>
              {edges.map(({ e, s, t }) => {
                if (!s || !t) return null;
                const x1 = s.x + CARD_W, y1 = s.y + CARD_H / 2, x2 = t.x, y2 = t.y + CARD_H / 2;
                const hot = (t.agentId ?? t.id === 'n-report') && t.alive;
                return (
                  <path
                    key={`${e.source}-${e.target}`}
                    className={`tqa-gedge${hot ? ' hot' : ''}`}
                    pathLength={1}
                    d={`M${x1},${y1} C${x1 + 70},${y1} ${x2 - 70},${y2} ${x2},${y2}`}
                  />
                );
              })}
            </svg>
            {nodes.map((n) => {
              if (!n.born) return null;
              const meta = agentMeta(n.agentId);
              const Icon = ID_ICON[n.id] ?? (n.agentId ? AGENT_ICON[n.agentId] ?? Bot : Bot);
              const isAgent = !!n.agentId || n.id === 'n-report';
              const sub = isAgent
                ? (panels.find((p) => p.key === (n.agentId ?? 'report'))?.doing || (n.alive ? '装载上下文…' : '已归档'))
                : n.sub ?? '';
              return (
                <div
                  key={n.id}
                  className={`tqa-gnode ${n.cls}${sel === n.id ? ' sel' : ''}`}
                  style={{ left: n.x, top: n.y, width: CARD_W, height: CARD_H }}
                  onClick={() => setSel(n.id === sel ? null : n.id)}
                >
                  <div className="gn-head">
                    <span className="gn-ic" style={{ background: `${meta.color}22`, color: meta.color }}><Icon size={13} /></span>
                    <span className="gn-label">{n.label}</span>
                    {isAgent && n.alive && <span className="gn-live" />}
                  </div>
                  <div className="gn-sub">{sub}</div>
                  <div className="gn-foot">
                    <span className={`gn-chip${n.cls === 'dead' ? ' gray' : n.cls === 'ok' ? ' ok' : n.cls === 'no' ? ' no' : ''}`}>
                      {n.id === 'n-confirm' ? (chip === '待确认' ? '待确认' : chip) : n.cls === 'dead' ? '已完成' : n.alive ? (isAgent ? '运行中' : '进行中') : '未开始'}
                    </span>
                    <span className="gn-pid">{isAgent ? (panels.find((p) => p.key === (n.agentId ?? 'report'))?.pid ?? 'PID-') : n.id.replace('n-', '').toUpperCase()}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 节点详情 */}
          {selNode && (
            <div className="tqa-g-detail">
              <div className="ph">
                <span className="bt">{selNode.label}</span>
                <span className="pid">{selNode.agentId ?? selNode.id.replace('n-', '')}</span>
                <span className="sp" />
                <button className="x" onClick={() => setSel(null)}><X size={12} /></button>
              </div>
              <div className="pb">
                {selPanel ? (
                  <>
                    <div className="row">状态：{selPanel.dead ? '已完成 · 已归档' : selPanel.doing}</div>
                    <div className="row">产出：{selPanel.count || '—'}</div>
                    <div className="lbl">调用明细</div>
                    {selPanel.calls.length === 0 && <div className="dim">暂无调用记录</div>}
                    {selPanel.calls.map((c, i) => (
                      <div className="tqa-cr" key={i}>
                        <span className="ctt">{c.t}s</span>
                        <span className={`ct ${c.cat}`}>{{ skill: 'SKILL', tool: 'TOOL', agent: 'AGT', hand: '交接' }[c.cat]}</span>
                        <span className="cn">{c.name}</span>
                        <span className="ci">{c.info}</span>
                      </div>
                    ))}
                    <div className="lbl">运行日志</div>
                    {selPanel.logs.map((l, i) => <div className="lg" key={i}><i>{l.t}s</i>{l.txt}</div>)}
                  </>
                ) : (
                  <div className="row">{STRUCT_DESC[selNode.id] ?? selNode.sub ?? ''}</div>
                )}
              </div>
            </div>
          )}
        </div>
        <div className="tqa-g-foot">拖拽平移 · 滚轮缩放 · 点击节点查看详情 · Esc 收起{pinned ? ' · 已固定' : ''}</div>
      </aside>
    </>
  );
}
