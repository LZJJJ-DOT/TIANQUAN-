/**
 * 图谱查询卡 · C2-⑤（关系构建的可视消费端）· 双模式
 * - 列表模式：中心实体卡 + 一跳关系行 + 点案件缩进展开二跳（原形态）
 * - 图谱模式：力导向小画布（GraphCanvas）——节点=真实查询实体，两跳封顶，
 *   折叠案件=灰色虚线环，点开=真实沙箱查询展开同案人（反回放原则贯穿）
 * 数据模型：nodes/edges（边表即图的邻接表：case_person_rel / 外键关系）
 */
import { useEffect, useRef, useState } from 'react';
import { Search, User, Car, FileWarning, PhoneCall, Route, ChevronDown, RefreshCw, List, GitFork } from 'lucide-react';
import GraphCanvas, { type GNode, type GEdge } from './GraphCanvas';

export type { GNode, GEdge };

async function q(sql: string): Promise<{ ok: boolean; cols?: string[]; rows?: unknown[][]; error?: string; ms?: number; reqId?: string }> {
  const r = await fetch('/api/lab/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql }),
  });
  return r.json();
}
const cell = (r: unknown[] | undefined, i: number) => (r && r[i] != null ? String(r[i]) : '');

interface Center { kind: 'person' | 'vehicle'; id: string; name: string; sub: string }

export default function GraphQuery({ onNotice }: { onNotice: (msg: string) => void }) {
  const [mode, setMode] = useState<'list' | 'graph'>('list');
  const [kw, setKw] = useState('');
  const [busy, setBusy] = useState(false);
  const [center, setCenter] = useState<Center | null>(null);
  const [nodes, setNodes] = useState<GNode[]>([]);
  const [edges, setEdges] = useState<GEdge[]>([]);
  const [qCount, setQCount] = useState(0);
  const [err, setErr] = useState('');

  /* 一跳构建（人中心）：并行四查 → 节点/边 */
  const buildPersonHop1 = async (id: string, name: string, tags: string, dob: string) => {
    const [al, cs, ve, vp] = await Promise.all([
      q(`SELECT COUNT(*), MIN(time), MAX(time) FROM alarm_view WHERE reporter_entity_id = '${id}'`),
      q(`SELECT c.case_no, c.title, r.role FROM case_person_rel r JOIN case_view c ON c.case_no = r.case_no WHERE r.entity_id = '${id}'`),
      q(`SELECT plate, model FROM vehicle_view WHERE owner_entity_id = '${id}'`),
      q(`SELECT COUNT(*) FROM vehicle_pass WHERE plate IN (SELECT plate FROM vehicle_view WHERE owner_entity_id = '${id}')`),
    ]);
    setQCount((c) => c + 4);
    const ns: GNode[] = [{ id, kind: 'person', label: name, sub: `${tags || '无标签'} · ${dob}`, hop: 0 }];
    const es: GEdge[] = [];
    if (al.ok && Number(cell(al.rows?.[0], 0)) > 0) {
      ns.push({ id: 'alarm', kind: 'alarm', label: `警情 ${cell(al.rows?.[0], 0)} 条`, sub: `${(cell(al.rows?.[0], 1) || '').slice(5, 10)} ~ ${(cell(al.rows?.[0], 2) || '').slice(5, 10)}`, hop: 1, collapsed: true, hop2Count: Number(cell(al.rows?.[0], 0)) });
      es.push({ from: id, to: 'alarm', label: '报案' });
    }
    if (cs.ok) {
      for (const r of cs.rows ?? []) {
        ns.push({ id: `case-${cell(r, 0)}`, kind: 'case', label: cell(r, 0), sub: cell(r, 1), hop: 1, collapsed: true });
        es.push({ from: id, to: `case-${cell(r, 0)}`, label: cell(r, 2) });
      }
    }
    if (ve.ok) {
      for (const r of ve.rows ?? []) {
        ns.push({ id: cell(r, 0), kind: 'vehicle', label: cell(r, 0), sub: cell(r, 1), hop: 1 });
        es.push({ from: id, to: cell(r, 0), label: '车主' });
      }
      if (vp.ok && Number(cell(vp.rows?.[0], 0)) > 0 && (ve.rows?.length ?? 0) > 0) {
        const plate = cell(ve.rows![0], 0);
        ns.push({ id: 'pass', kind: 'pass', label: `过车 ${cell(vp.rows?.[0], 0)} 条`, sub: '近 30 天卡口', hop: 1, collapsed: true, hop2Count: Number(cell(vp.rows?.[0], 0)) });
        es.push({ from: plate, to: 'pass', label: '过车' });
      }
    }
    setNodes(ns); setEdges(es);
  };

  /* 一跳构建（车中心） */
  const buildVehicleHop1 = async (plate: string, model: string) => {
    const [vp, ow] = await Promise.all([
      q(`SELECT COUNT(*), MAX(pass_time) FROM vehicle_pass WHERE plate = '${plate}'`),
      q(`SELECT p.name, p.entity_id, p.tags FROM vehicle_view v JOIN person_view p ON p.entity_id = v.owner_entity_id WHERE v.plate = '${plate}'`),
    ]);
    setQCount((c) => c + 2);
    const ns: GNode[] = [{ id: plate, kind: 'vehicle', label: plate, sub: model, hop: 0 }];
    const es: GEdge[] = [];
    if (vp.ok && Number(cell(vp.rows?.[0], 0)) > 0) {
      ns.push({ id: 'pass', kind: 'pass', label: `过车 ${cell(vp.rows?.[0], 0)} 条`, sub: `最近 ${(cell(vp.rows?.[0], 1) || '').slice(5, 16)}`, hop: 1, collapsed: true, hop2Count: Number(cell(vp.rows?.[0], 0)) });
      es.push({ from: plate, to: 'pass', label: '过车' });
    }
    if (ow.ok && (ow.rows?.length ?? 0) > 0) {
      const r = ow.rows![0];
      ns.push({ id: cell(r, 1), kind: 'person', label: cell(r, 0), sub: cell(r, 2) || '无标签', hop: 1 });
      es.push({ from: plate, to: cell(r, 1), label: '车主' });
    }
    setNodes(ns); setEdges(es);
  };

  /* 搜索：先按人名，无果降级车牌 */
  const search = async () => {
    const k = kw.trim();
    if (!k || busy) return;
    setBusy(true); setErr(''); setNodes([]); setEdges([]); setCenter(null); setQCount(0);
    try {
      const esc = k.replace(/'/g, "''");
      const p = await q(`SELECT entity_id, name, tags, dob FROM person_view WHERE name LIKE '%${esc}%' LIMIT 5`);
      setQCount((c) => c + 1);
      if (p.ok && (p.rows?.length ?? 0) > 0) {
        const r = p.rows![0];
        const c = { kind: 'person' as const, id: cell(r, 0), name: cell(r, 1), sub: `${cell(r, 2) || '无标签'} · ${cell(r, 3)}` };
        setCenter(c);
        await buildPersonHop1(c.id, c.name, cell(r, 2), cell(r, 3));
        if ((p.rows?.length ?? 0) > 1) onNotice(`「${k}」命中 ${p.rows!.length} 个实体，默认展开第一个（重名组走实体复核队列裁决）`);
      } else {
        const v = await q(`SELECT plate, model FROM vehicle_view WHERE plate LIKE '%${esc}%' LIMIT 5`);
        setQCount((c) => c + 1);
        if (v.ok && (v.rows?.length ?? 0) > 0) {
          const r = v.rows![0];
          const c = { kind: 'vehicle' as const, id: cell(r, 0), name: cell(r, 0), sub: cell(r, 1) };
          setCenter(c);
          await buildVehicleHop1(c.id, cell(r, 1));
        } else setErr(`未命中「${k}」——试试姓名（张三/李四）或车牌（京N8F2Q6）`);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  };

  /* 折叠/展开关系节点（案件→同案人 / 警情→逐条记录 / 过车→逐条记录）——点开=真实查询；
   * nodesRef 惰性读 + in-flight 守卫防并发双触发；仅 hop1 聚合节点可展开（两跳封顶） */
  const nodesRef = useRef<GNode[]>([]);
  useEffect(() => { nodesRef.current = nodes; }, [nodes]);
  const edgesRef = useRef<GEdge[]>([]);
  useEffect(() => { edgesRef.current = edges; }, [edges]);
  const inflight = useRef<Set<string>>(new Set());
  const toggleNode = async (nodeId: string) => {
    const node = nodesRef.current.find((n) => n.id === nodeId);
    if (!node || node.loading || !center || inflight.current.has(nodeId)) return;
    if (node.hop !== 1 || !['case', 'alarm', 'pass'].includes(node.kind)) return;
    inflight.current.add(nodeId);
    try {
      if (node.collapsed === false) {
        /* 收起：移除二跳子节点与边 */
        setNodes((ns) => ns
          .filter((n) => !(n.hop === 2 && edgesRef.current.some((e) => e.from === nodeId && e.to === n.id)))
          .map((n) => (n.id === nodeId ? { ...n, collapsed: true } : n)));
        setEdges((es) => es.filter((e) => e.from !== nodeId));
        return;
      }
      setNodes((ns) => ns.map((n) => (n.id === nodeId ? { ...n, loading: true } : n)));
      let children: GNode[] = [];
      let childEdges: GEdge[] = [];
      if (node.kind === 'case') {
        const caseNo = nodeId.replace('case-', '');
        const h = await q(`SELECT p.name, r.role, p.entity_id FROM case_person_rel r JOIN person_view p ON p.entity_id = r.entity_id WHERE r.case_no = '${caseNo}' AND r.entity_id != '${center.id}'`);
        children = (h.rows ?? []).map((x, i) => ({ id: cell(x, 2) || `${nodeId}-p${i}`, kind: 'person' as const, label: cell(x, 0), sub: cell(x, 2), hop: 2 as const }));
        childEdges = (h.rows ?? []).map((x, i) => ({ from: nodeId, to: cell(x, 2) || `${nodeId}-p${i}`, label: cell(x, 1) }));
        if (children.length === 0) onNotice(`${caseNo} 无其他关联人员`);
      } else if (node.kind === 'alarm') {
        const h = await q(`SELECT time, type, subtype, location FROM alarm_view WHERE reporter_entity_id = '${center.id}' ORDER BY time DESC LIMIT 20`);
        children = (h.rows ?? []).map((x, i) => ({ id: `${nodeId}-r${i}`, kind: 'alarm' as const, label: `${cell(x, 0).slice(5, 10)} ${cell(x, 1)}`, sub: cell(x, 3), hop: 2 as const }));
        childEdges = children.map((c) => ({ from: nodeId, to: c.id, label: '报案' }));
      } else {
        const plate = edgesRef.current.find((e) => e.to === nodeId)?.from ?? center.id;
        const h = await q(`SELECT pass_time, checkpoint FROM vehicle_pass WHERE plate = '${plate}' ORDER BY pass_time DESC LIMIT 20`);
        children = (h.rows ?? []).map((x, i) => ({ id: `${nodeId}-r${i}`, kind: 'pass' as const, label: cell(x, 0).slice(5, 16), sub: cell(x, 1), hop: 2 as const }));
        childEdges = children.map((c) => ({ from: nodeId, to: c.id, label: '经过' }));
      }
      setQCount((c) => c + 1);
      setNodes((ns) => [
        ...ns.map((n) => (n.id === nodeId ? { ...n, loading: false, collapsed: false, hop2Count: children.length } : n)),
        ...children.filter((c) => !ns.some((n) => n.id === c.id)),
      ]);
      setEdges((es) => [...es.filter((e) => e.from !== nodeId), ...childEdges]);
    } finally {
      inflight.current.delete(nodeId);
    }
  };

  /* 列表模式渲染：从 nodes/edges 派生（保持原视觉） */
  const centerEdges = center ? edges.filter((e) => e.from === center.id) : [];
  const passEdge = center?.kind === 'person' ? edges.find((e) => e.from && e.to === 'pass') : null;
  const vehicleNode = center?.kind === 'person' ? nodes.find((n) => n.kind === 'vehicle') : null;

  return (
    <div className="dfe-graph">
      <div className="dfe-graph-cap">
        <b>图谱查询</b>
        {center && (
          <span className="dfe-gstats">实体 {nodes.length} · 关系 {edges.length} · 沙箱查询 {qCount} 次（全审计）</span>
        )}
        {center && (
          <span className="dfe-gmode">
            <button className={mode === 'list' ? 'on' : ''} onClick={() => setMode('list')}><List size={10} />列表</button>
            <button className={mode === 'graph' ? 'on' : ''} onClick={() => setMode('graph')}><GitFork size={10} />图谱</button>
          </span>
        )}
        <span className="dfe-graph-capsub">实体为中心 · 两跳封顶 · 每次展开均为真实查询（审计留痕）</span>
      </div>
      <div className="dfe-graph-bar">
        <Search size={13} />
        <input
          value={kw}
          placeholder="输入姓名（张三 / 李四）或车牌（京N8F2Q6），回车查询"
          onChange={(e) => setKw(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void search(); }}
        />
        <button disabled={busy || !kw.trim()} onClick={() => void search()}>{busy ? <RefreshCw size={12} className="spin" /> : '查询'}</button>
      </div>

      {err && <div className="dfe-graph-err">{err}</div>}

      {center && mode === 'graph' && (
        <GraphCanvas nodes={nodes} edges={edges} centerId={center.id} onToggle={(id) => void toggleNode(id)} />
      )}

      {center && mode === 'list' && (
        <div className="dfe-graph-body">
          <div className={`dfe-gcenter ${center.kind}`}>
            {center.kind === 'person' ? <User size={16} /> : <Car size={16} />}
            <div>
              <b>{center.name}</b>
              <i>{center.kind === 'person' ? center.id : '车辆实体'} · {center.sub}</i>
            </div>
          </div>
          <div className="dfe-grels">
            {centerEdges.length === 0 && <div className="empty">该实体暂无关联记录</div>}
            {centerEdges.map((e) => {
              const target = nodes.find((n) => n.id === e.to)!;
              const expandable = !!target && target.hop === 1 && ['case', 'alarm', 'pass'].includes(target.kind);
              const passChild = vehicleNode && e.to === vehicleNode.id ? edges.find((x) => x.from === vehicleNode.id && x.to === 'pass') : null;
              const hop2 = expandable ? edges.filter((x) => x.from === e.to) : [];
              return (
                <div key={e.to} className={`dfe-grel${hop2.length ? ' open' : ''}${expandable ? ' expandable' : ''}`}>
                  <div className="row" onClick={() => expandable && void toggleNode(e.to)}>
                    {target?.kind === 'vehicle' ? <Car size={12} className="ic" /> : target?.kind === 'alarm' ? <PhoneCall size={12} className="ic" /> : target?.kind === 'pass' ? <Route size={12} className="ic" /> : target?.kind === 'case' ? <FileWarning size={12} className="ic" /> : <User size={12} className="ic" />}
                    <span className="lb">—{e.label}→</span>
                    <span className="tx">{target?.label}{target?.sub && target.kind === 'case' ? ` ${target.sub}` : ''}{target?.loading ? ' · 查询中…' : ''}</span>
                    {expandable && <ChevronDown size={12} className={`chv${hop2.length ? ' up' : ''}`} />}
                  </div>
                  {passChild && (() => {
                    const passNode = nodes.find((n) => n.id === 'pass');
                    const passKids = edges.filter((x) => x.from === 'pass');
                    const passExp = passNode?.collapsed === false;
                    return (
                      <div className="hop2">
                        <div className="hrow clickable" onClick={() => void toggleNode('pass')}>
                          <span className="lb">—过车→</span>
                          <b>{passNode?.label}{passNode?.loading ? ' · 查询中…' : ''}</b>
                          <ChevronDown size={11} className={`chv${passExp ? ' up' : ''}`} />
                        </div>
                        {passExp && passKids.map((h) => {
                          const p = nodes.find((n) => n.id === h.to);
                          return (
                            <div key={h.to} className="hrow sub">
                              <span className="lb">—{h.label}→</span>
                              <b>{p?.label}</b>
                              <i>{p?.sub}</i>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                  {hop2.length > 0 && (
                    <div className="hop2">
                      {hop2.map((h) => {
                        const p = nodes.find((n) => n.id === h.to);
                        return (
                          <div key={h.to} className="hrow">
                            <span className="lb">—{h.label}→</span>
                            <b>{p?.label}</b>
                            <i>{p?.sub}</i>
                          </div>
                        );
                      })}
                      <span className="haudit">二跳查询 · 真实沙箱执行（计入右上审计计数）</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!center && !err && (
        <div className="dfe-graph-hint">
          「四库联查」即在此关联图上检索路径：搜一个人 → 报警记录 / 涉案 / 名下车辆 / 过车轨迹一次拉出，点案件展开同案人（二跳）——跨库 join 由平台翻译，模型与民警都不需要知道表结构。列表 / 图谱双模式，数据同源。
        </div>
      )}
    </div>
  );
}
