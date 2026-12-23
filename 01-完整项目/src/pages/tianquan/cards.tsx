import type { CardSpec } from '../../types';

/* theme-lab 卡片族：把 12 种 CardSpec 映射到静态母本的 pcard 质感。
 * confirm 卡不在此渲染（带交互态，由 ChatMsg 掌管）。 */

function Pcard({ children }: { children: React.ReactNode }) {
  return <div className="tqa-pcard">{children}</div>;
}
function Head({ name, age }: { name: string; age?: string }) {
  return (
    <div className="pchead">
      <span className="pcname">{name}</span>
      {age ? <span className="pcage">{age}</span> : null}
    </div>
  );
}
const Chips = ({ items, on = false }: { items: string[]; on?: boolean }) => (
  <div className="tqa-skl">{items.map((s, i) => <span key={i} className={on || i < items.length - 1 ? 'on' : ''}>{s}</span>)}</div>
);

function SkillCard({ c }: { c: Extract<CardSpec, { kind: 'skill' }> }) {
  return (
    <Pcard>
      <Head name={c.title} age={c.skillId ? `${c.skillId} · 已完成` : '已完成'} />
      {c.inputs.length > 0 && <div style={{ fontSize: 10.5, color: 'var(--dim)', margin: '4px 0 0' }}>输入 · {c.inputs.join(' / ')}</div>}
      <Chips items={c.pipeline} on />
      {c.resultStats && c.resultStats.length > 0 && (
        <div className="pcstat" style={{ marginTop: 6 }}>
          {c.resultStats.map((s, i) => <span key={i}>{s.label} <b style={{ color: 'var(--txt)' }}>{s.value}</b></span>)}
        </div>
      )}
      {c.resultNote && <div style={{ fontSize: 11, color: 'var(--sub)', marginTop: 5 }}>{c.resultNote}</div>}
    </Pcard>
  );
}

function DataQueryCard({ c }: { c: Extract<CardSpec, { kind: 'dataQuery' }> }) {
  return (
    <Pcard>
      <Head name={c.title} age="Data Query · 经 DFE 统一数据空间执行 · 已完成" />
      {c.sql && (
        <>
          <div style={{ fontSize: 10, color: 'var(--dim)', margin: '5px 0 0' }}>SQL（自然语言转查询 Skill 生成）</div>
          <div className="tqa-code">{c.sql}</div>
        </>
      )}
      <div style={{ fontSize: 10, color: 'var(--dim)', margin: '6px 0 3px' }}>访问数据源</div>
      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
        {c.databases.map((d, i) => <span key={i} className="tqa-srctag">{d}</span>)}
      </div>
      {c.table && (
        <table className="tqa-table">
          <thead><tr>{c.table.headers.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
          <tbody>{c.table.rows.map((r, i) => <tr key={i}>{r.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
        </table>
      )}
      {c.relation && (
        <div className="pclog" style={{ marginTop: 6 }}>
          {c.relation.items.map((it, i) => <div key={i}>{it.name} · {it.rel}</div>)}
        </div>
      )}
      {c.resultNote && <div className="pcstat" style={{ marginTop: 6 }}><span>{c.resultNote}</span></div>}
    </Pcard>
  );
}

function TimelineCard({ c }: { c: Extract<CardSpec, { kind: 'timeline' }> }) {
  return (
    <Pcard>
      <Head name={c.title} />
      <div className="tqa-tl">
        {c.events.map((e, i) => (
          <div key={i} className={e.highlight ? 'hi' : ''}>
            <i>{e.time}</i>
            <span>{e.label}</span>
          </div>
        ))}
      </div>
    </Pcard>
  );
}

function CitationCard({ c }: { c: Extract<CardSpec, { kind: 'citation' }> }) {
  return (
    <Pcard>
      <Head name={c.title} age="知识库检索" />
      <div className="tqa-cite">
        {c.items.map((it, i) => (
          <div key={i}><span>{it.name} · <span style={{ color: 'var(--sub)' }}>{it.scope}</span></span><em>{it.source}</em></div>
        ))}
      </div>
    </Pcard>
  );
}

function DecomposeCard({ c }: { c: Extract<CardSpec, { kind: 'decompose' }> }) {
  return (
    <Pcard>
      <Head name={c.title} age="拆解完成 ✓" />
      <div className="tqa-dec">
        <ul>{c.steps.map((s, i) => <li key={i}><i>✓</i>{s}</li>)}</ul>
      </div>
    </Pcard>
  );
}

function ReportGenCard({ c }: { c: Extract<CardSpec, { kind: 'reportGen' }> }) {
  return (
    <Pcard>
      <Head name={c.title} age="章节渐进生成 · 已完成" />
      {c.inputs.length > 0 && <div style={{ fontSize: 10.5, color: 'var(--dim)', margin: '4px 0 0' }}>输入 · {c.inputs.join(' / ')}</div>}
      <Chips items={c.sections} on />
    </Pcard>
  );
}

function FinalCard({ c, onAction }: { c: Extract<CardSpec, { kind: 'final' }>; onAction?: (label: string) => void }) {
  const st: [string, string][] = [
    [c.duration, '任务耗时'], [String(c.agentCount), '参与 Agent'], [String(c.skillCount), '调用 Skill'],
    [String(c.dataSourceCount), '访问数据源'], [String(c.docCount), '处理文档'], [String(c.videoCount), '分析视频'],
  ];
  return (
    <Pcard>
      <Head name="任务完成" age="成功" />
      <div style={{ fontSize: 11.5, color: 'var(--sub)', margin: '4px 0 2px' }}>全部子任务执行完毕，结果已通过一致性核验（演示）</div>
      <div className="tqa-fin">
        {st.map(([v, l], i) => <div key={i}><b>{v}</b><span>{l}</span></div>)}
      </div>
      <div className="tqa-tagrow">
        {['查看完整报告', '查看任务执行链', '导出报告'].map((t) => (
          <span key={t} onClick={() => onAction?.(t)}>{t}</span>
        ))}
      </div>
    </Pcard>
  );
}

function ChartCard({ c }: { c: Extract<CardSpec, { kind: 'chart' }> }) {
  const vals = c.data.map((d) => Number(d[c.yName] ?? 0));
  const max = Math.max(...vals, 1);
  const hiIdx = vals.length - 1;
  return (
    <Pcard>
      <Head name={c.title} age={`${c.data.length} 点 · ${c.chartType === 'line' ? '趋势' : '对比'}`} />
      <div className="tqa-chart-bars">
        {vals.map((v, i) => (
          <span key={i} className={i === hiIdx ? 'hi' : ''} style={{ height: `${Math.max(3, (v / max) * 100)}%` }} />
        ))}
      </div>
      <div className="tqa-chart-cap">
        <span>{String(c.data[0]?.[c.xKey] ?? '')}</span>
        <span>{String(c.data[c.data.length - 1]?.[c.xKey] ?? '今天')}</span>
      </div>
      {c.note && <div className="pcstat" style={{ marginTop: 5 }}><span>{c.note}</span>{c.source ? <span className="n4">{c.source}</span> : null}</div>}
    </Pcard>
  );
}

function CodeCard({ c }: { c: Extract<CardSpec, { kind: 'code' }> }) {
  return (
    <Pcard>
      <Head name={c.filename} age={`${c.language} · ${c.code.split('\n').length} 行`} />
      <div className="tqa-code">{c.code}</div>
    </Pcard>
  );
}

function AgentDefCard({ c }: { c: Extract<CardSpec, { kind: 'agentDef' }> }) {
  return (
    <Pcard>
      <Head name={c.name} age="定义生成 ✓" />
      <div style={{ fontSize: 11, color: 'var(--sub)', margin: '3px 0 2px' }}>{c.desc}</div>
      <div className="pclog">{c.items.map((it, i) => <div key={i}>{it.label}: {it.value}</div>)}</div>
    </Pcard>
  );
}

function StatGridCard({ c }: { c: Extract<CardSpec, { kind: 'statGrid' }> }) {
  return (
    <Pcard>
      <Head name={c.title} />
      <div className="tqa-fin" style={{ gridTemplateColumns: `repeat(${Math.min(c.stats.length, 4)}, 1fr)` }}>
        {c.stats.map((s, i) => <div key={i}><b>{s.value}</b><span>{s.label}</span></div>)}
      </div>
    </Pcard>
  );
}

/* 产物文件（工程卡 → 产物查看器抽屉的载荷） */
export interface ProjectArtifact { title: string; files: { path: string; lang: string; code: string }[] }

/* vibe-coding 工程卡：文件树进度 + 单测结果；完成态可打开产物查看器 */
function ProjectCard({ c, onAction }: { c: Extract<CardSpec, { kind: 'project' }>; onAction?: (label: string, art?: ProjectArtifact) => void }) {
  return (
    <Pcard>
      <Head name={c.title} age={`工程产物 · ${c.status}`} />
      <div className="pcfiles">
        {c.files.map((f) => (
          <div key={f.path} className={f.done === false ? 'todo' : ''}>
            <span className="lng">{f.lang}</span>
            <span className="pth">{f.path}</span>
            {f.done === false ? <em>待生成</em> : <i>✓</i>}
          </div>
        ))}
      </div>
      {c.tests && (
        <div className="pctests">
          单元测试 <b>{c.tests.passed}/{c.tests.total}</b> 通过{c.tests.note ? <span className="n"> · {c.tests.note}</span> : null}
        </div>
      )}
      {c.artifact && (
        <button className="pcbtn" onClick={() => onAction?.('查看产物', { title: c.title, files: c.files })}>
          查看产物（{c.files.length} 个文件 · 文件树 × 预览）
        </button>
      )}
    </Pcard>
  );
}

export function CardBlock({ card, onAction }: { card: CardSpec; onAction?: (label: string, art?: ProjectArtifact) => void }) {
  switch (card.kind) {
    case 'skill': return <SkillCard c={card} />;
    case 'dataQuery': return <DataQueryCard c={card} />;
    case 'timeline': return <TimelineCard c={card} />;
    case 'citation': return <CitationCard c={card} />;
    case 'decompose': return <DecomposeCard c={card} />;
    case 'reportGen': return <ReportGenCard c={card} />;
    case 'final': return <FinalCard c={card} onAction={onAction} />;
    case 'chart': return <ChartCard c={card} />;
    case 'code': return <CodeCard c={card} />;
    case 'project': return <ProjectCard c={card} onAction={onAction} />;
    case 'agentDef': return <AgentDefCard c={card} />;
    case 'statGrid': return <StatGridCard c={card} />;
    case 'confirm': return null; // 由 ChatMsg 渲染（带交互态）
    default: return null;
  }
}
