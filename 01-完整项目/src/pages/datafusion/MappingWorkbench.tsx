/**
 * 映射工作台 · C1-②③（源抽屉「映射契约」Tab 升级：字段映射表 + 契约 YAML 双视图）
 * - 输入=物理字段（异构拼音名 bjlx/hjrybh/hphm…），输出=语义视图字段（人话名）
 * - 状态机：已映射 / 待映射（AI 建议置顶）/ 已冻结（漂移拦截，行内 diff + 重映射提案）
 * - 码值字典：码值字段行展开显示枚举翻译（bjlx: 01=纠纷…）
 * - 只读旁路口径：这里配置的是"天权侧的翻译规则"，源库字段一个都不改
 */
import { Fragment, useMemo, useState } from 'react';
import { Sparkles, ChevronDown, Snowflake, RefreshCw } from 'lucide-react';
import type { DbSource } from '../../types';

/* 语义目标字段池（按语义视图） */
const TARGET_POOL: Record<string, string[]> = {
  alarm_view: ['time', 'district', 'street', 'location', 'type', 'subtype', 'level', 'status', 'reporter_name', 'reporter_entity_id'],
  person_view: ['entity_id', 'name', 'id_card', 'gender', 'dob', 'district', 'street', 'address', 'tags'],
  case_view: ['case_no', 'title', 'type', 'level', 'status', 'occurred_at', 'district', 'street', 'location'],
  vehicle_view: ['plate', 'owner_entity_id', 'model', 'color'],
  vehicle_pass: ['plate', 'checkpoint', 'pass_time'],
  case_person_rel: ['case_no', 'entity_id', 'role'],
};

/* AI 推荐映射（物理字段 → 语义目标；与契约 YAML 生成器同源，两视图永不矛盾） */
export const RECOMMEND: Record<string, string> = {
  person_id: 'entity_id', name_masked: 'name', gender: 'gender', birth_year: 'dob', household_addr: 'address', live_addr: 'address',
  id_masked: 'id_card', tag: 'tags',
  hjrybh: 'entity_id', hjh: '', hzgx: '', hjdz: 'address',
  ldrybh: 'entity_id', ldd: 'address', djrq: '', ldlx: '',
  gzdxbh: 'entity_id', bqlx: 'tags', bqdj: '', bqly: '', bqyxq: '',
  bjbh: '', bjsj: '', jjsj: 'time', bjdd: 'location', xzqdm: 'district', bjlx: 'type', bjdj: 'level',
  bjrxm: 'reporter_name', bjrdh: '', jybh: '', czzt: 'status', czjg: '', glajbh: '', jjqd: '',
  pjbh: '', pwdw: '', pjsj: '', dcsj: '', xcfk: '',
  thbh: '', thkssj: '', thsc: '', lywjsy: '',
  ajbh: 'case_no', ajmc: 'title', bar: 'type', blzt: 'status', lasj: 'occurred_at', badw: '', ajjk: '',
  gxbh: '', rybh: 'entity_id', jsgx: 'role',
  hphm: 'plate', hplx: '', clpp: '', clxh: 'model', css: 'color', jdcsyr: 'owner_entity_id', zcdjrq: '', cllx: '',
  gcbh: '', kkbh: 'checkpoint', gcsj: 'pass_time', cdh: '', cssd: '',
  event_id: '', flow_id: '', pass_id: '', call_id: '', rel_id: '', prog_id: '', checkpoint_id: '', hh_id: '',
};

/* 码值字典（码值外挂的真实形态；键=物理字段名，与 seed 数据值域一致） */
export const DICTS: Record<string, [string, string][]> = {
  bjlx: [['01', '纠纷'], ['02', '盗窃'], ['03', '扰序'], ['04', '诈骗'], ['05', '伤害'], ['06', '求助'], ['07', '交通']],
  bjdj: [['1', '一般'], ['2', '较大'], ['3', '重大']],
  czzt: [['0', '待处置'], ['1', '处置中'], ['2', '已办结'], ['9', '已归档']],
  ldlx: [['1', '流入'], ['2', '流出']],
  gender: [['1', '男'], ['2', '女']],
};

interface Row {
  field: string; type: string; semantic: string;
  target: string; ai: boolean; frozen: boolean; dict?: boolean;
  table: string;
}

export default function MappingWorkbench({ src, yaml, driftActive, onProposal }: {
  src: DbSource;
  yaml: string;
  driftActive: boolean;
  onProposal: () => void;
}) {
  const [view, setView] = useState<'fields' | 'yaml'>('fields');
  const [openDict, setOpenDict] = useState<string | null>(null);
  const [openFrozen, setOpenFrozen] = useState(true);

  /* 目标池：该库全部语义视图的字段并集（多视图库不再错挂单一池） */
  const pool = useMemo(() => {
    const set = new Set<string>();
    for (const v of src.views ?? []) for (const p of TARGET_POOL[v.name] ?? []) set.add(p);
    if (!set.size) for (const ps of Object.values(TARGET_POOL)) for (const p of ps) set.add(p); // 未纳入子集的库：演示全集供预演
    return [...set];
  }, [src]);

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const t of src.tables) {
      for (const f of t.fields) {
        const rec = RECOMMEND[f.name];
        out.push({
          field: f.name, type: f.type, semantic: f.semantic, table: t.name,
          target: rec ?? '',
          ai: rec !== undefined && !!rec,
          /* 漂移案例：警情库 bjlx 行在提案批准前冻结 */
          frozen: f.name === 'bjlx' && src.id === 'db-alert' && driftActive,
          dict: !!DICTS[f.name],
        });
      }
    }
    return out;
  }, [src, driftActive]);

  const mapped = rows.filter((r) => r.target && !r.frozen).length;
  const frozen = rows.filter((r) => r.frozen).length;
  const pending = rows.length - mapped - frozen;
  const coverage = Math.round((mapped / Math.max(1, rows.length)) * 100);

  /* 按物理表分组（多表库字段不再混排；组头带组内映射统计） */
  const groups = useMemo(() => {
    const m = new Map<string, { cn: string; rows: Row[] }>();
    for (const t of src.tables) m.set(t.name, { cn: t.cnName, rows: [] });
    for (const r of rows) m.get(r.table)?.rows.push(r);
    return [...m.entries()];
  }, [src, rows]);

  return (
    <div className="dfe-d-bd dfe-mwb">
      <div className="dfe-mwb-top">
        <div className="segs">
          <button className={view === 'fields' ? 'on' : ''} onClick={() => setView('fields')}>字段映射</button>
          <button className={view === 'yaml' ? 'on' : ''} onClick={() => setView('yaml')}>契约 YAML</button>
        </div>
        <div className="stats">
          <span>{rows.length} 字段</span><i>·</i>
          <span className="ok">已映射 {mapped}</span><i>·</i>
          <span className="warm">待映射 {pending}</span>
          {frozen > 0 && <><i>·</i><span className="danger">冻结 {frozen}</span></>}
          <b>覆盖率 {coverage}%</b>
        </div>
      </div>
      <p className="dfe-intro">
        物理字段（①层 · 异构命名）→ 语义视图字段（③层 · 人话命名）的<b>翻译规则</b>——配置在天权侧，源库一个字段都不改。
        破坏性变更自动冻结行，人工重映射 + 提案审批后解冻。
      </p>

      {view === 'yaml' ? (
        <pre className="dfe-yaml">{yaml}</pre>
      ) : (
        <div className="dfe-mwb-rows">
          <div className="dfe-mwb-h">
            <span>物理字段（源库）</span><span>类型</span><span>语义目标（语义视图）</span><span>状态</span>
          </div>
          {!src.views?.length && (
            <div className="dfe-mwb-noset">该源未纳入实验室演示子集（6 张语义视图覆盖警情/案件/人员/车辆四库）——下方目标字段池为演示全集，仅供映射预演。</div>
          )}
          {groups.map(([tname, g]) => (
            <Fragment key={tname}>
              <div className="dfe-mwb-grp">
                <code>{tname}</code>
                <span>{g.cn} · {g.rows.length} 字段 · 已映射 {g.rows.filter((r) => r.target && !r.frozen).length}</span>
              </div>
              {g.rows.map((r) => (
            <div key={r.table + r.field} className={`dfe-mwb-row${r.frozen ? ' frozen' : ''}`}>
              <span className="pf">
                <code>{r.field}</code>
                {r.dict && (
                  <button className={`dict${openDict === r.field ? ' on' : ''}`} onClick={() => setOpenDict(openDict === r.field ? null : r.field)}>
                    <ChevronDown size={10} />码值
                  </button>
                )}
              </span>
              <span className="pt">{r.type}</span>
              <span className="tg">
                {r.frozen ? (
                  <em className="frz-tag"><Snowflake size={10} />已冻结 · 待重映射</em>
                ) : r.target ? (
                  <em className="tgt">{r.target}</em>
                ) : (
                  <select defaultValue="" onChange={() => undefined} aria-label="选择语义目标">
                    <option value="">待映射…</option>
                    {pool.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                )}
                {r.ai && !r.frozen && <i className="ai"><Sparkles size={9} />AI 建议</i>}
              </span>
              <span className={`st ${r.frozen ? 'frozen' : r.target ? 'ok' : 'pending'}`}>
                {r.frozen ? '冻结' : r.target ? '已映射' : '待映射'}
              </span>
              {r.dict && openDict === r.field && (
                <div className="dfe-dict">
                  <span className="cap">码值字典（外挂 · 平台侧翻译）</span>
                  {DICTS[r.field].map(([k, v]) => <span key={k} className="kv"><code>{k}</code>→{v}</span>)}
                </div>
              )}
              {r.frozen && openFrozen && (
                <div className="dfe-frozendetail">
                  <div className="dl"><i>−</i><code>bjlx</code> 字段下线<span>本映射受影响 · 管道已冻结</span></div>
                  <div className="ins"><i>＋</i><code>bjlx_big</code> / <code>bjlx_small</code> 新增<span>报警类型（大类 / 小类）</span></div>
                  <button className="propose" onClick={onProposal}><RefreshCw size={10} />生成重映射提案（bjlx = bjlx_big ∥ bjlx_small）</button>
                </div>
              )}
            </div>
              ))}
            </Fragment>
          ))}
        </div>
      )}
    </div>
  );
}
