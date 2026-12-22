import { useEffect, useMemo, useRef, useState } from 'react';
import type { PanelCard } from './useAssistantShow';

interface Props {
  panels: PanelCard[];
  chip: string;
  bid: string;
  req: string;
  produce: number;
}

const CATN: Record<string, string> = { skill: 'SKILL', tool: 'TOOL', agent: 'AGT', hand: '交接' };

/** 进程活动面板（438px）：存活=刷日志+计数，死亡=塌缩一行灰摘要，点卡片展开调用明细 */
export default function ProcessPanel({ panels, chip, bid, req, produce }: Props) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [ages, setAges] = useState<Record<string, string>>({});
  const [tps, setTps] = useState(0);
  const feedRef = useRef<HTMLDivElement | null>(null);

  /* 进程流自动滚底 */
  useEffect(() => {
    const el = feedRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [panels]);

  const alive = useMemo(() => panels.filter((p) => !p.dead).length, [panels]);
  const done = panels.length - alive;
  const chipDone = chip === '待确认' || chip === '已确认' || chip === '已驳回';

  /* 存活时长 + 吞吐（局部节拍，200/400ms） */
  useEffect(() => {
    const iv = window.setInterval(() => {
      const now = performance.now();
      const next: Record<string, string> = {};
      panels.forEach((p) => { if (!p.dead) next[p.key] = `存活 ${((now - p.born) / 1000).toFixed(1)}s`; });
      setAges(next);
    }, 250);
    return () => window.clearInterval(iv);
  }, [panels]);
  useEffect(() => {
    const iv = window.setInterval(() => {
      setTps((v) => (alive ? Math.round(640 + Math.random() * 340) : Math.max(0, Math.round(v * 0.55))));
    }, 400);
    return () => window.clearInterval(iv);
  }, [alive]);

  const toggle = (key: string) => setOpen((o) => ({ ...o, [key]: !o[key] }));

  /* 展开语义：存活卡默认展开（用户手动收起除外）；死亡卡默认收起（点明细展开） */
  const isOpen = (p: PanelCard) => (p.dead ? open[p.key] === true : open[p.key] !== false);

  const renderMore = (p: PanelCard) => {
    const ns = { skill: 0, tool: 0, agent: 0, hand: 0 };
    p.calls.forEach((c) => { ns[c.cat] += 1; });
    return (
      <>
        {p.calls.map((c, i) => (
          <div className="tqa-cr" key={i}>
            <span className="ctt">{c.t}s</span>
            <span className={`ct ${c.cat}`}>{CATN[c.cat]}</span>
            <span className="cn">{c.name}</span>
            <span className="ci">{c.info}</span>
          </div>
        ))}
        <div className="tqa-fp-stats">
          Skill ×{ns.skill} · 工具 ×{ns.tool} · 子代理 ×{ns.agent} · 交接 ×{ns.hand} · 上级：天权编排
        </div>
      </>
    );
  };

  return (
    <div className="tqa-panel" id="tqa-panel">
      <div className="tqa-b-head">
        <span className="bt">进程面板</span>
        <span className="bid">{bid}</span>
        <span className={`tqa-bchip${chipDone ? ' done' : ''}`}><i />{chip}</span>
      </div>
      <div className="tqa-req"><span className="who">任务</span>{req}</div>
      <div className="tqa-feed" ref={feedRef}>
        {panels.length === 0 && <div className="tqa-empty">等待进程派生…（卡片可点击展开明细）</div>}
        {panels.map((p) => {
          const open_ = isOpen(p);
          return (
            <div key={p.key} className={`tqa-fpcard${p.dead ? ' dead' : ''}${open_ ? ' open' : ''}`}>
              {p.dead ? (
                <div className="tqa-fp-sum" onClick={() => toggle(p.key)}>
                  <span dangerouslySetInnerHTML={{ __html: p.deadSum ?? `<b>✓ ${p.label}</b>` }} />
                  <span className="fr"><i className="chv">▶</i> 明细</span>
                </div>
              ) : (
                <div className="tqa-fp-head" onClick={() => toggle(p.key)}>
                  <span className="tqa-fp-name">{p.label}</span>
                  <span className="tqa-fp-pid">{p.pid}</span>
                  <span className="tqa-fp-age">{ages[p.key] ?? '存活 0.0s'}</span>
                  <span className="tqa-fp-chv">▶</span>
                </div>
              )}
              <div className="tqa-fp-body"><div className="tqa-fp-body-in">
                <div className="tqa-fp-log">
                  {p.logs.slice(-2).map((l, i) => <div key={i}><i>{l.t}s</i>{l.txt}</div>)}
                </div>
                <div className="tqa-fp-stat">
                  <span className="tqa-spin" />
                  <span className="tqa-fp-do">{p.dead ? '已归档' : p.doing}</span>
                  <span className="tqa-fp-count">{p.count}</span>
                </div>
                <div className="tqa-fp-more">{renderMore(p)}</div>
              </div></div>
            </div>
          );
        })}
      </div>
      <div className="tqa-b-foot">
        <span>活跃 <b>{alive}</b></span>
        <span>完成 <b>{done}</b></span>
        <span>产出 <b>{produce}</b></span>
        <span>吞吐 <b>{tps}</b> tok/s</span>
        <span className="hint">▸ 点卡片看明细</span>
      </div>
    </div>
  );
}
