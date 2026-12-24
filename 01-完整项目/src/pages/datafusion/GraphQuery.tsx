/**
 * 图谱查询卡 · C2-⑤（关系构建的可视消费端：实体为中心的图遍历查询器）
 * - 克制形态：不做力导向大图——搜索 → 中心实体卡 → 一跳关系列表 → 点开二跳（同案人）
 * - 反回放原则：每次展开都是 /api/lab/query 真实沙箱查询（带审计号+耗时），
 *   图谱不是画出来的，是查出来的
 */
import { useState } from 'react';
import { Search, User, Car, FileWarning, PhoneCall, Route, ChevronDown, RefreshCw } from 'lucide-react';

interface Center {
  kind: 'person' | 'vehicle';
  id: string; name: string; sub: string;
}
interface Rel {
  key: string; icon: typeof PhoneCall; label: string; text: string; audit: string;
  hop2?: { name: string; role: string; entity: string }[]; hop2Audit?: string; hop2Loading?: boolean;
}

async function q(sql: string): Promise<{ ok: boolean; cols?: string[]; rows?: unknown[][]; error?: string; ms?: number; reqId?: string }> {
  const r = await fetch('/api/lab/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql }),
  });
  return r.json();
}
const cell = (r: unknown[] | undefined, i: number) => (r && r[i] != null ? String(r[i]) : '');

export default function GraphQuery({ onNotice }: { onNotice: (msg: string) => void }) {
  const [kw, setKw] = useState('');
  const [busy, setBusy] = useState(false);
  const [center, setCenter] = useState<Center | null>(null);
  const [rels, setRels] = useState<Rel[]>([]);
  const [err, setErr] = useState('');

  /* 搜索：先按人名，无果再按车牌 */
  const search = async () => {
    const k = kw.trim();
    if (!k || busy) return;
    setBusy(true); setErr(''); setRels([]); setCenter(null);
    try {
      const p = await q(`SELECT entity_id, name, tags, dob FROM person_view WHERE name LIKE '%${k.replace(/'/g, "''")}%' LIMIT 5`);
      if (p.ok && (p.rows?.length ?? 0) > 0) {
        const r = p.rows![0];
        await expand({ kind: 'person', id: cell(r, 0), name: cell(r, 1), sub: `${cell(r, 2) || '无标签'} · ${cell(r, 3)}` }, p.reqId ?? '');
        if ((p.rows?.length ?? 0) > 1) onNotice(`「${k}」命中 ${p.rows!.length} 个实体，默认展开第一个（重名组走实体复核队列裁决）`);
      } else {
        const v = await q(`SELECT plate, model, owner_entity_id FROM vehicle_view WHERE plate LIKE '%${k.replace(/'/g, "''")}%' LIMIT 5`);
        if (v.ok && (v.rows?.length ?? 0) > 0) {
          const r = v.rows![0];
          await expand({ kind: 'vehicle', id: cell(r, 0), name: cell(r, 0), sub: cell(r, 1) }, v.reqId ?? '');
        } else setErr(`未命中「${k}」——试试姓名（张三/李四）或车牌（京N8F2Q6）`);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  };

  /* 一跳：中心实体 → 关系列表（全真查） */
  const expand = async (c: Center, _rootAudit: string) => {
    setCenter(c);
    const out: Rel[] = [];
    if (c.kind === 'person') {
      const [al, cs, ve, vp] = await Promise.all([
        q(`SELECT COUNT(*), MIN(time), MAX(time) FROM alarm_view WHERE reporter_entity_id = '${c.id}'`),
        q(`SELECT c.case_no, c.title, r.role FROM case_person_rel r JOIN case_view c ON c.case_no = r.case_no WHERE r.entity_id = '${c.id}'`),
        q(`SELECT plate, model FROM vehicle_view WHERE owner_entity_id = '${c.id}'`),
        q(`SELECT COUNT(*) FROM vehicle_pass WHERE plate IN (SELECT plate FROM vehicle_view WHERE owner_entity_id = '${c.id}')`),
      ]);
      if (al.ok && Number(cell(al.rows?.[0], 0)) > 0) {
        out.push({ key: 'alarm', icon: PhoneCall, label: '—报案人→', text: `警情 ${cell(al.rows?.[0], 0)} 条（${(cell(al.rows?.[0], 1) || '').slice(5, 10)} ~ ${(cell(al.rows?.[0], 2) || '').slice(5, 10)}）`, audit: al.reqId ?? '' });
      }
      if (cs.ok) {
        for (const r of cs.rows ?? []) {
          out.push({ key: 'case-' + cell(r, 0), icon: FileWarning, label: `—${cell(r, 2)}→`, text: `${cell(r, 0)} ${cell(r, 1)}`, audit: cs.reqId ?? '' });
        }
      }
      if (ve.ok) {
        for (const r of ve.rows ?? []) {
          out.push({ key: 'veh-' + cell(r, 0), icon: Car, label: '—车主→', text: `${cell(r, 0)} · ${cell(r, 1)}`, audit: ve.reqId ?? '' });
        }
        if (vp.ok && Number(cell(vp.rows?.[0], 0)) > 0) {
          out.push({ key: 'pass', icon: Route, label: '—过车轨迹→', text: `${cell(vp.rows?.[0], 0)} 条卡口记录（近 30 天）`, audit: vp.reqId ?? '' });
        }
      }
    } else {
      const vp = await q(`SELECT checkpoint, pass_time FROM vehicle_pass WHERE plate = '${c.id}' ORDER BY pass_time DESC LIMIT 4`);
      const ow = await q(`SELECT p.name, p.entity_id, p.tags FROM vehicle_view v JOIN person_view p ON p.entity_id = v.owner_entity_id WHERE v.plate = '${c.id}'`);
      out.push({ key: 'pass', icon: Route, label: '—过车轨迹→', text: '最近卡口命中（倒序）', audit: vp.reqId ?? '' });
      if (vp.ok) {
        for (const r of vp.rows ?? []) out.push({ key: 'pt-' + cell(r, 1), icon: Route, label: '', text: `${(cell(r, 1) || '').slice(5, 16)} · ${cell(r, 0)}`, audit: vp.reqId ?? '' });
      }
      if (ow.ok && (ow.rows?.length ?? 0) > 0) {
        const r = ow.rows![0];
        out.push({ key: 'owner', icon: User, label: '—车主→', text: `${cell(r, 0)}（${cell(r, 2) || '无标签'}）`, audit: ow.reqId ?? '' });
      }
    }
    setRels(out);
  };

  /* 二跳：案件 → 同案人（点案件行展开） */
  const hop2 = async (rel: Rel) => {
    if (rel.hop2 || rel.hop2Loading) return;
    const caseNo = rel.key.replace('case-', '');
    setRels((rs) => rs.map((r) => (r.key === rel.key ? { ...r, hop2Loading: true } : r)));
    const h = await q(`SELECT p.name, r.role, p.entity_id FROM case_person_rel r JOIN person_view p ON p.entity_id = r.entity_id WHERE r.case_no = '${caseNo}' AND r.entity_id != '${center?.id ?? ''}'`);
    setRels((rs) => rs.map((r) => (r.key === rel.key ? {
      ...r, hop2Loading: false, hop2Audit: h.reqId ?? '',
      hop2: (h.rows ?? []).map((x) => ({ name: cell(x, 0), role: cell(x, 1), entity: cell(x, 2) })),
    } : r)));
  };

  return (
    <div className="dfe-graph">
      <div className="dfe-graph-cap">
        <b>图谱查询</b>
        <span>实体为中心 · 一跳 / 二跳图遍历 · 每次展开均为沙箱真实查询（审计留痕）</span>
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

      {center && (
        <div className="dfe-graph-body">
          <div className={`dfe-gcenter ${center.kind}`}>
            {center.kind === 'person' ? <User size={16} /> : <Car size={16} />}
            <div>
              <b>{center.name}</b>
              <i>{center.kind === 'person' ? center.id : '车辆实体'} · {center.sub}</i>
            </div>
          </div>
          <div className="dfe-grels">
            {rels.length === 0 && <div className="empty">该实体暂无关联记录</div>}
            {rels.map((r) => (
              <div key={r.key} className={`dfe-grel${r.hop2 ? ' open' : ''}${r.key.startsWith('case-') ? ' expandable' : ''}`}>
                <div className="row" onClick={() => r.key.startsWith('case-') && void hop2(r)}>
                  {r.icon && <r.icon size={12} className="ic" />}
                  <span className="lb">{r.label}</span>
                  <span className="tx">{r.text}</span>
                  {r.key.startsWith('case-') && <ChevronDown size={12} className={`chv${r.hop2 ? ' up' : ''}`} />}
                </div>
                {r.hop2Loading && <div className="hop2 loading"><RefreshCw size={10} className="spin" />查询同案人…</div>}
                {r.hop2 && r.hop2.length > 0 && (
                  <div className="hop2">
                    {r.hop2.map((h) => (
                      <div key={h.entity} className="hrow">
                        <span className="lb">—{h.role}→</span>
                        <b>{h.name}</b>
                        <i>{h.entity}</i>
                      </div>
                    ))}
                    <span className="haudit">二跳查询 · 审计 {r.hop2Audit}</span>
                  </div>
                )}
                {r.hop2 && r.hop2.length === 0 && <div className="hop2"><span className="haudit">该案无其他关联人员</span></div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {!center && !err && (
        <div className="dfe-graph-hint">
          「四库联查」即在此关联图上检索路径：搜一个人 → 报警记录 / 涉案 / 名下车辆 / 过车轨迹一次拉出，点案件展开同案人（二跳）——跨库 join 由平台翻译，模型与民警都不需要知道表结构。
        </div>
      )}
    </div>
  );
}
