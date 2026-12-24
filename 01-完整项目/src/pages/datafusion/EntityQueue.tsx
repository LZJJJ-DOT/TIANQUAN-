/**
 * 实体复核队列 · C1-④（实体对齐产物卡 → 人在环路队列）
 * 口径：对齐 = 多字段概率匹配（证件号为主 + 姓名/生日/地址加权），非精确 join；
 * 低置信组必须人工裁决——确认合并 / 拒绝 / 跳过，产出写薄映射表（源记录 → ENT_ID）。
 */
import { useEffect, useState } from 'react';
import { X, Check, ShieldOff, SkipForward, Fingerprint } from 'lucide-react';

interface Group {
  id: string;
  title: string;
  records: { src: string; name: string; note: string }[];
  evidence: { label: string; w: number }[];
  confidence: number;
  suggest: 'merge' | 'reject';
}

const GROUPS: Group[] = [
  {
    id: 'g1',
    title: '张三 · 三源记录',
    records: [
      { src: '警情库', name: '张三', note: '报警人 · 无证件号（报警仅留姓名电话）' },
      { src: '案件库', name: '张三', note: 'A110105-0917 嫌疑人 · 证件号尾号异常（录错）' },
      { src: '人员库', name: '张三', note: '基准记录 · person_info + focus_person' },
    ],
    evidence: [
      { label: '姓名完全一致', w: 0.4 },
      { label: '证件号前 6 位一致（尾段异常）', w: 0.25 },
      { label: '户籍地址同街道（中关村）', w: 0.18 },
    ],
    confidence: 0.83,
    suggest: 'merge',
  },
  {
    id: 'g2',
    title: '李四 · 两源记录',
    records: [
      { src: '案件库', name: '李四', note: 'A110105-0917 同案人' },
      { src: '人员库', name: '李四', note: '前科人员 · 基准记录' },
    ],
    evidence: [
      { label: '姓名完全一致', w: 0.4 },
      { label: '证件号一致（脱敏比对前6后4）', w: 0.31 },
      { label: '生日一致', w: 0.05 },
    ],
    confidence: 0.76,
    suggest: 'merge',
  },
  {
    id: 'g3',
    title: '王伟 · 重名疑似组（低置信）',
    records: [
      { src: '警情库', name: '王伟', note: '报警人 · 朝阳区建外街道' },
      { src: '人员库', name: '王伟', note: '工作对象 · 丰台区丰台街道' },
    ],
    evidence: [
      { label: '姓名完全一致', w: 0.4 },
      { label: '户籍地址不同区', w: -0.12 },
      { label: '生日不一致', w: -0.15 },
    ],
    confidence: 0.41,
    suggest: 'reject',
  },
];

type Decision = 'merged' | 'rejected' | 'skipped';

export default function EntityQueue({ open, onClose, onFirstMerge }: {
  open: boolean;
  onClose: () => void;
  onFirstMerge: () => void;
}) {
  const [decided, setDecided] = useState<Record<string, Decision>>({});
  useEffect(() => { if (open) setDecided({}); }, [open]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && open) onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, onClose]);
  if (!open) return null;

  const remain = GROUPS.filter((g) => !decided[g.id]).length;
  const merged = Object.values(decided).filter((d) => d === 'merged').length;

  const decide = (id: string, d: Decision) => {
    setDecided((prev) => ({ ...prev, [id]: d }));
    if (d === 'merged' && id === 'g1') onFirstMerge();
  };

  return (
    <div className="dfe-wiz-mask" onClick={onClose}>
      <div className="dfe-wiz dfe-eq" onClick={(e) => e.stopPropagation()}>
        <header className="dfe-wiz-hd">
          <span className="ic eq"><Fingerprint size={16} strokeWidth={2} /></span>
          <div className="tt">
            <b>实体对齐 · 人工复核队列</b>
            <i>剩 {remain} 组 · 已合并 {merged} 组 · 低置信组人工裁决（人在环路）</i>
          </div>
          <button className="dfe-x" onClick={onClose}><X size={15} /></button>
        </header>

        <div className="dfe-eq-bd">
          <p className="dfe-intro">
            对齐是<b>概率匹配</b>而非精确 join：证件号为主锚、姓名/生日/地址加权；低于阈值必须人工裁决。
            裁决结果写入<b>薄映射表</b>（源记录 → ENT_ID + 置信度），源库记录保持原样。
          </p>

          {GROUPS.map((g) => {
            const d = decided[g.id];
            return (
              <div key={g.id} className={`dfe-eq-group${d ? ` done ${d}` : ''}${g.suggest === 'reject' ? ' lowconf' : ''}`}>
                <div className="hd">
                  <b>{g.title}</b>
                  <span className={`sug ${g.suggest === 'merge' ? 'ok' : 'danger'}`}>
                    {g.suggest === 'merge' ? '系统建议：合并' : '系统建议：不合并（重名）'}
                  </span>
                  <span className="conf">
                    <i style={{ width: `${g.confidence * 100}%` }} />
                    <em>{g.confidence.toFixed(2)}</em>
                  </span>
                </div>
                <div className="recs">
                  {g.records.map((r, i) => (
                    <div key={i} className="rec">
                      <span className="src">{r.src}</span>
                      <b>{r.name}</b>
                      <span className="note">{r.note}</span>
                    </div>
                  ))}
                </div>
                <div className="evd">
                  <span className="cap">匹配依据（加权）</span>
                  {g.evidence.map((e, i) => (
                    <span key={i} className={`kv ${e.w < 0 ? 'neg' : ''}`}>
                      {e.label}<em>{e.w > 0 ? '+' : ''}{e.w.toFixed(2)}</em>
                    </span>
                  ))}
                </div>
                {!d ? (
                  <div className="ops">
                    <button className="ok" onClick={() => decide(g.id, 'merged')}><Check size={11} />确认合并</button>
                    <button className="no" onClick={() => decide(g.id, 'rejected')}><ShieldOff size={11} />拒绝（非同一人）</button>
                    <button className="skip" onClick={() => decide(g.id, 'skipped')}><SkipForward size={11} />跳过</button>
                  </div>
                ) : (
                  <div className={`verdict ${d}`}>
                    {d === 'merged' ? `✓ 已合并 · 薄映射表已写入（源记录 → ENT_P_xxx）` : d === 'rejected' ? '✗ 已拒绝 · 保持独立实体' : '↷ 已跳过 · 留在队列待复核'}
                  </div>
                )}
              </div>
            );
          })}

          {remain === 0 && (
            <div className="dfe-eq-clear">
              <b>队列已清空</b>
              <span>本批合并 {merged} 组 · 拒绝 {Object.values(decided).filter((x) => x === 'rejected').length} 组 · 跳过 {Object.values(decided).filter((x) => x === 'skipped').length} 组</span>
              <span>映射结果进入下一期融合（第 129 期）生效 · 全程留痕可回滚</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
