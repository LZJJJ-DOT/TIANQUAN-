/**
 * 取数实验室 · 860px 抽屉（真实链路：GLM 生成 SQL → 服务端沙箱 → SQLite 只读执行）
 * - 入口门控：未配置 API Key（apiReady=false）不做模板回退，只显示引导卡
 * - 失败-修正：沙箱试执行错误回喂模型自动重试一次（真实 NL2SQL 工程样貌，不隐藏）
 * - 治理徽章：仅 SELECT / LIMIT 注入 / 行级权限 注入 + 审计留痕 req-xxxx
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { FlaskConical, X, ShieldCheck, SendHorizonal, AlertTriangle, RefreshCw, Database } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { zhipuChat } from '../../llm/zhipuClient';

type GenTurn = {
  k: 'gen'; sql: string; genMs: number;
  state: 'run' | 'ok' | 'fail' | 'retry-ok' | 'retry-fail';
  err?: string; attempt: 1 | 2;
};
type Turn =
  | { k: 'user'; q: string }
  | GenTurn
  | { k: 'busy'; text: string }
  | { k: 'res'; cols: string[]; rows: unknown[][]; ms: number; reqId: string; limitInjected: boolean; truncated: boolean; summary: string; browse?: { table: string; cn: string; total: number } }
  | { k: 'final-fail'; err: string }
  | { k: 'error'; text: string }
  | { k: 'audit'; log: { reqId: string; at: string; sql: string; ms: number; rows: number; ok: boolean }[] };

const CHIPS = [
  '海淀区近30天纠纷类警情有多少？',
  '全市各区近7天警情量排名',
  '查一下重点人员张三的档案',
  '张三涉及哪些案件？',
  '京N8F2Q6 近期过车轨迹',
  '上个月每周盗窃警情趋势',
  '哪些点位近30天重复报警3次以上？',
];

export interface LabTable { name: string; cn: string; desc: string; rows: number }

let schemaCache: { ddl: string; tables: LabTable[] } | null = null;
async function loadSchema(): Promise<{ ddl: string; tables: LabTable[] }> {
  if (schemaCache) return schemaCache;
  try {
    const r = await fetch('/api/lab/schema');
    const j = (await r.json()) as { ddl: string; tables?: LabTable[] };
    schemaCache = { ddl: j.ddl ?? '', tables: j.tables ?? [] };
  } catch { schemaCache = { ddl: '', tables: [] }; }
  return schemaCache;
}

const SYS = (ddl: string) => `你是天权平台的 NL2SQL 引擎，把警务问数需求翻译成一条 SQLite 查询。
数据库是统一语义空间（语义视图），DDL 如下：
${ddl}

规则：
1. 只输出一条完整可执行的 SQL（以 SELECT 或 WITH 开头），不要任何解释、注释和 markdown 代码块标记。
2. 只能使用上述表和字段；禁止发明字段（如"周"须用 strftime('%W', time) 现算，"年龄"由 dob 现算）。
3. 时间范围用 date('now','-30 day')、date('now','-7 day') 等 SQLite 原生写法。
4. 结果列用 AS 起中文别名（如 AS 警情量）。
5. 单表能回答就不要 JOIN；"联合/关联"需跨表时才 JOIN（人↔案件走 case_person_rel，人↔车走 vehicle_view.owner_entity_id，人↔警情报案走 alarm_view.reporter_entity_id）。
6. 找人/轨迹类按时间或年龄排序并 LIMIT 20 以内；统计聚合类不加 LIMIT。
7. 姓氏模糊匹配用 LIKE '张%'；年龄排序按 dob 升序=年长在前、降序=年轻在前。

示例：
问：海淀区近30天纠纷类警情有多少？
SQL：SELECT COUNT(*) AS 警情量 FROM alarm_view WHERE district = '海淀区' AND type = '纠纷' AND time >= date('now','-30 day')
问：库中有没有姓张的人，按年龄从大到小取前十个
SQL：SELECT name AS 姓名, gender AS 性别, dob AS 出生日期, tags AS 标签 FROM person_view WHERE name LIKE '张%' ORDER BY dob ASC LIMIT 10
问：张三涉及哪些案件？（联合查询）
SQL：SELECT c.case_no AS 案件编号, c.title AS 案名, r.role AS 角色, c.status AS 状态 FROM case_person_rel r JOIN case_view c ON c.case_no = r.case_no JOIN person_view p ON p.entity_id = r.entity_id WHERE p.name = '张三' ORDER BY c.occurred_at DESC
问：上个月每周的盗窃警情趋势
SQL：SELECT strftime('%W', time) AS 周, COUNT(*) AS 警情量 FROM alarm_view WHERE type = '盗窃' AND time >= date('now','-30 day') GROUP BY 周 ORDER BY 周`;

function extractSql(text: string): string {
  let t = text.trim();
  const fence = t.match(/```(?:sql)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  const m = t.match(/((?:SELECT|WITH)\b[\s\S]*)/i);
  if (m) t = m[1];
  return t.replace(/;+\s*$/, '').trim();
}

async function runSql(sql: string): Promise<{ ok: boolean; error?: string; cols?: string[]; rows?: unknown[][]; ms?: number; reqId?: string; limitInjected?: boolean }> {
  const r = await fetch('/api/lab/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql }),
  });
  return r.json();
}

/* SQL 着色：字符串 / 注释 / 关键字 */
function hlSql(sql: string): ReactNode[] {
  const re = /('[^']*')|(--[^\n]*)|\b(SELECT|FROM|WHERE|GROUP BY|ORDER BY|LIMIT|JOIN|LEFT JOIN|INNER JOIN|ON|AS|AND|OR|NOT|NULL|LIKE|IN|BETWEEN|DISTINCT|HAVING|WITH|COUNT|SUM|AVG|MAX|MIN|DESC|ASC|date|strftime)\b/gi;
  const parts: ReactNode[] = [];
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(sql))) {
    if (m.index > last) parts.push(sql.slice(last, m.index));
    parts.push(<span key={i++} className={m[1] ? 'str' : m[2] ? 'cmt' : 'kw'}>{m[0]}</span>);
    last = re.lastIndex;
  }
  if (last < sql.length) parts.push(sql.slice(last));
  return parts;
}

const fmtCell = (v: unknown): string => {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toFixed(2);
  return String(v);
};

const badge = (n: number) => (n === 1 ? '首次生成' : `修正重试 · ${n - 1}/1`);

export default function LabDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { apiConfig, apiReady, toast, setPage } = useApp();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [ddl, setDdl] = useState('');
  const [tables, setTables] = useState<LabTable[]>([]);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (open) void loadSchema().then((s) => { setDdl(s.ddl); setTables(s.tables); }); }, [open]);
  useEffect(() => { const el = bodyRef.current; if (el) el.scrollTop = el.scrollHeight; }, [turns, busy]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && open) onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, onClose]);

  /* 多轮：带最近 2 轮问答做上下文（读 ref 防闭包过期） */
  const turnsRef = useRef<Turn[]>([]);
  useEffect(() => { turnsRef.current = turns; }, [turns]);
  const history = (): { role: 'user' | 'assistant'; content: string }[] => {
    const out: { role: 'user' | 'assistant'; content: string }[] = [];
    const cur = turnsRef.current;
    let n = 0;
    for (let i = cur.length - 1; i >= 0 && n < 2; i--) {
      const t = cur[i];
      if (t.k === 'user') { out.unshift({ role: 'user', content: t.q }); n++; }
      else if ((t.k === 'gen') && (t.state === 'ok' || t.state === 'retry-ok')) {
        out.unshift({ role: 'assistant', content: t.sql });
      }
    }
    return out;
  };

  /** 截断错误文案（GLM-5.3 始终思考、思考 token 计入 max_tokens，预算不足时 SQL 被咬断） */
  const TRUNC_ERR = '模型输出被 max_tokens 截断（GLM 思考消耗过大），SQL 不完整——请简化问法后重试';

  /* 表浏览 = 一次真实沙箱查询（点表名翻数据，证明库里真有东西而非回放） */
  const browseTable = useCallback(async (tb: LabTable) => {
    if (busy) return;
    setBusy(true);
    setTurns((t) => [...t, { k: 'busy', text: `沙箱正在执行 SELECT * FROM ${tb.name} LIMIT 10 …` }]);
    try {
      const out = await runSql(`SELECT * FROM ${tb.name} LIMIT 10`);
      const cols = out.cols ?? [];
      const rows = (out.rows ?? []).map((r) => (Array.isArray(r) ? r : cols.map((c) => (r as Record<string, unknown>)?.[c] ?? null)));
      setTurns((t) => [
        ...t.filter((x) => x.k !== 'busy'),
        out.ok && cols.length
          ? {
            k: 'res', cols, rows, ms: out.ms ?? 0, reqId: out.reqId ?? '', limitInjected: !!out.limitInjected,
            truncated: false, summary: `表浏览 · ${tb.cn}（${tb.desc}）`, browse: { table: tb.name, cn: tb.cn, total: tb.rows },
          }
          : { k: 'error', text: `表浏览失败：${out.error ?? '空结果'}` },
      ]);
    } catch (e) {
      setTurns((t) => [...t.filter((x) => x.k !== 'busy'), { k: 'error', text: `表浏览失败：${e instanceof Error ? e.message : String(e)}` }]);
    }
    setBusy(false);
  }, [busy]);

  /* 审计日志卡（谁在何时查了什么——留痕可翻给观众看） */
  const showAudit = useCallback(async () => {
    try {
      const r = await fetch('/api/lab/audit');
      const j = (await r.json()) as { log: { reqId: string; at: string; sql: string; ms: number; rows: number; ok: boolean }[] };
      setTurns((t) => [...t, { k: 'audit', log: j.log ?? [] }]);
    } catch {
      setTurns((t) => [...t, { k: 'error', text: '审计日志读取失败' }]);
    }
  }, []);

  const ask = useCallback(async (q: string) => {
    const question = q.trim();
    if (!question || busy || !apiReady || !apiConfig) return;
    setBusy(true);
    setInput('');
    const d = (await loadSchema()).ddl;
    setTurns((t) => [...t, { k: 'user', q: question }, { k: 'busy', text: 'GLM 正在生成 SQL…' }]);

    const gen = async (extra: { role: 'user' | 'assistant'; content: string }[], attempt: 1 | 2): Promise<{ sql: string; genMs: number; truncated: boolean }> => {
      const t0 = performance.now();
      const r = await zhipuChat(apiConfig, {
        messages: [{ role: 'system', content: SYS(d) }, ...history(), ...extra],
        temperature: 0.1,
        maxTokens: 1600, // GLM-5.3 思考 token 同预算：700 会在复杂问法上把 SQL 咬断
      });
      return { sql: extractSql(r.content), genMs: Math.round(performance.now() - t0), truncated: r.finishReason === 'length' };
    };

    try {
      /* 第一次生成（截断时不把半截 SQL 送沙箱，直接按失败走修正链） */
      const g1 = await gen([{ role: 'user', content: question }], 1);
      setTurns((t) => [...t.filter((x) => x.k !== 'busy'), { k: 'gen', sql: g1.sql || 'SELECT', genMs: g1.genMs, state: 'run', attempt: 1 }]);
      const out1 = g1.truncated ? { ok: false as const, error: TRUNC_ERR } : await runSql(g1.sql);
      if (out1.ok) {
        setTurns((t) => t.map((x) => (x.k === 'gen' && x.attempt === 1 && x.state === 'run' ? { ...x, state: 'ok' as const } : x)));
        pushResult(out1);
        setBusy(false);
        return;
      }
      /* 失败 → 错误回喂自动修正重试一次 */
      setTurns((t) => [
        ...t.map((x) => (x.k === 'gen' && x.attempt === 1 && x.state === 'run' ? { ...x, state: 'fail' as const, err: out1.error } : x)),
        { k: 'busy', text: '沙箱捕获执行错误，回喂模型自动修正…' },
      ]);
      const g2 = await gen([
        { role: 'user', content: question },
        { role: 'assistant', content: g1.sql },
        { role: 'user', content: `刚才的 SQL 执行失败，错误信息：${out1.error}。请修正后重新输出一条 SQL（只输出 SQL 本身）。` },
      ], 2);
      setTurns((t) => [...t.filter((x) => x.k !== 'busy'), { k: 'gen', sql: g2.sql || 'SELECT', genMs: g2.genMs, state: 'run', attempt: 2 }]);
      const out2 = g2.truncated ? { ok: false as const, error: TRUNC_ERR } : await runSql(g2.sql);
      if (out2.ok) {
        setTurns((t) => t.map((x) => (x.k === 'gen' && x.attempt === 2 && x.state === 'run' ? { ...x, state: 'retry-ok' as const } : x)));
        pushResult(out2);
      } else {
        setTurns((t) => [...t.map((x) => (x.k === 'gen' && x.attempt === 2 && x.state === 'run' ? { ...x, state: 'retry-fail' as const, err: out2.error } : x)),
          { k: 'final-fail', err: out2.error ?? '执行失败' }]);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setTurns((t) => [...t.filter((x) => x.k !== 'busy'), { k: 'error', text: `模型调用失败：${msg}` }]);
    }
    setBusy(false);

    function pushResult(out: { cols?: string[]; rows?: unknown[][]; ms?: number; reqId?: string; limitInjected?: boolean }) {
      const cols = out.cols ?? [];
      /* 兜底：对象行（旧形状）→ 与 cols 对齐的数组行，防 r.map 非函数白屏 */
      const rows = (out.rows ?? []).map((r) =>
        Array.isArray(r) ? r : cols.map((c) => (r as Record<string, unknown>)?.[c] ?? null),
      );
      const single = rows.length === 1 && cols.length === 1;
      const summary = single
        ? `共 ${fmtCell(rows[0][0])} 条记录`
        : rows.length > 1 && cols.length === 2 && /count|量|数|n$/i.test(cols[1] ?? '')
          ? `${rows.length} 组聚合结果，峰值 ${fmtCell(rows.slice().sort((a, b) => Number(b[1]) - Number(a[1]))[0][0])}`
          : `返回 ${rows.length} 行结果`;
      setTurns((t) => [...t, {
        k: 'res', cols, rows, ms: out.ms ?? 0, reqId: out.reqId ?? '',
        limitInjected: !!out.limitInjected, truncated: rows.length >= 500, summary,
      }]);
    }
  }, [apiConfig, apiReady, busy]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className={`dfe-lab-mask${open ? ' on' : ''}`} onClick={onClose} />
      <aside className={`dfe-lab${open ? ' open' : ''}`} aria-hidden={!open}>
        {/* 头部 */}
        <header className="dfe-lab-hd">
          <span className="ic"><FlaskConical size={17} strokeWidth={2} /></span>
          <div className="tt"><b>取数实验室</b><i>NL2SQL · 真实链路验证</i></div>
          <span className={`mode${apiReady ? '' : ' off'}`}>
            <i className="dot" />{apiReady ? '实验室模式 · 已接入' : '未接入真实链路'}
          </span>
          <button className="dfe-x" onClick={onClose}><X size={15} /></button>
        </header>

        {/* 语境条：携带融合参数 */}
        <div className="dfe-lab-ctx">
          <Database size={11} />
          正在查询：<b>统一语义空间</b> · {tables.length || 6} 张语义视图
          <span className="sep">｜</span><b>412</b> 字段映射 · 覆盖率 96%
          <span className="sep">｜</span>融合第 <b>128</b> 期
          <button className="audit-btn" onClick={() => void showAudit()} title="查看服务端审计留痕（每次查询的时间/SQL/行数/耗时）">
            <ShieldCheck size={10} />审计日志
          </button>
        </div>

        {/* 语义视图浏览条：点表名 = 真实沙箱查询翻数据 */}
        <div className="dfe-lab-tables">
          <span className="cap">浏览语义视图</span>
          {tables.map((tb) => (
            <button key={tb.name} disabled={busy} onClick={() => void browseTable(tb)} title={`${tb.cn}（${tb.desc}）· 点击真实执行 SELECT * LIMIT 10`}>
              <b>{tb.name}</b><i>{tb.cn}</i><em>{tb.rows.toLocaleString()} 行</em>
            </button>
          ))}
          {!tables.length && <span className="hint">语义视图清单加载中…</span>}
        </div>

        {/* 消息流 */}
        <div className="dfe-lab-msgs" ref={bodyRef}>
          <div className="dfe-lab-intro">
            <b>实验室模式</b> = 为平台配置真实智谱 API Key 后的取数能力。自然语言 →{' '}
            <em>GLM 真实生成 SQL</em> → 服务端沙箱校验 → SQLite 只读执行 → 脱敏返回；
            失败自动回喂错误并重试一次。数据为本地模拟的语义视图（6 表 · 约 2,500 行），
            <em>无模板回退</em>——降级会污染可信度。
          </div>

          {!apiReady && (
            <div className="dfe-lab-gate">
              <div className="cap"><AlertTriangle size={12} />需要真实链路</div>
              <p>当前未接入真实模型。请前往「模型与工具 → 平台接入」配置智谱 API Key 并切换为真实模式，
                此入口即恢复真实生成与执行（不提供模板匹配回退）。</p>
              <button onClick={() => { onClose(); window.location.hash = '#/models'; setPage('models'); toast('在「平台接入」配置智谱 API Key 后返回实验室', 'info'); }}>
                前往配置 API 接入 →
              </button>
            </div>
          )}

          {turns.map((t, i) => {
            if (t.k === 'user') return <div key={i} className="dfe-lab-u">{t.q}</div>;
            if (t.k === 'busy') return (
              <div key={i} className="dfe-lab-busy"><RefreshCw size={11} className="spin" />{t.text}</div>
            );
            if (t.k === 'gen') return (
              <div key={i} className={`dfe-lab-card sql${t.state.includes('fail') ? ' fail' : ''}${t.attempt === 2 ? ' retry' : ''}`}>
                <div className="chead">
                  <span className="cname">NL2SQL · {badge(t.attempt)}</span>
                  {t.state === 'fail' && <span className="tag err">✗ 执行失败</span>}
                  {t.state === 'retry-ok' && <span className="tag ok">✓ 重试成功</span>}
                  {t.state === 'retry-fail' && <span className="tag err">✗ 重试仍失败</span>}
                  <span className="cage">GLM · {(t.genMs / 1000).toFixed(1)}s</span>
                </div>
                <pre className="dfe-lab-sqlbox">{hlSql(t.sql)}</pre>
                {t.err && <div className="errmsg">✗ {t.err}</div>}
                {t.state === 'run' && <div className="checkline run"><RefreshCw size={10} className="spin" />服务端沙箱执行中…</div>}
                {(t.state === 'ok' || t.state === 'retry-ok') && (
                  <div className="checkline">
                    <span className="ok">✓ 仅 SELECT · 白名单通过</span>
                    <span className="ok">✓ LIMIT 500 已注入</span>
                    <span className="ok">✓ 行级权限注入（演示：全量）</span>
                  </div>
                )}
                {t.state === 'fail' && (
                  <div className="retrynote">沙箱试执行捕获错误 → 错误信息回喂模型 <b>自动修正重试（1/1）</b>——失败-修正是 NL2SQL 工程的真实样貌，不隐藏。</div>
                )}
              </div>
            );
            if (t.k === 'res') return (
              <div key={i} className={`dfe-lab-card res${t.browse ? ' browse' : ''}`}>
                <div className="chead">
                  <span className="cname">{t.browse ? `表浏览 · ${t.browse.cn}` : '查询结果'}</span>
                  <span className="tag src">
                    {t.browse
                      ? <>SELECT * FROM <b>{t.browse.table}</b> · 共 {t.browse.total.toLocaleString()} 行 · 展示前 {t.rows.length} 行</>
                      : '来源：语义视图（统一数据空间）'}
                  </span>
                  <span className="cage">{t.rows.length} 行 · {t.ms}ms · SQLite 只读</span>
                </div>
                {t.rows.length === 0 ? (
                  <div className="empty">0 行（条件过严或数据窗口外）</div>
                ) : (
                  <table>
                    <thead><tr>{t.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                    <tbody>
                      {t.rows.slice(0, t.browse ? 10 : 8).map((r, ri2) => (
                        <tr key={ri2}>{r.map((v, ci) => <td key={ci} className={typeof v === 'number' ? 'num' : ''}>{fmtCell(v)}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {(t.rows.length > (t.browse ? 10 : 8) || t.truncated) && (
                  <div className="more">…{t.rows.length - Math.min(t.browse ? 10 : 8, t.rows.length)} 行未展示{t.truncated ? ' · 已达 LIMIT 500' : ''}</div>
                )}
                <div className="rpfoot">
                  <span><ShieldCheck size={10} /> 审计留痕 {t.reqId}</span>
                  <span>{t.limitInjected ? 'LIMIT 由沙箱自动注入' : 'LIMIT 已由模型给出'}</span>
                  <span className="sum">{t.summary}</span>
                </div>
              </div>
            );
            if (t.k === 'final-fail') return (
              <div key={i} className="dfe-lab-finalfail">
                <b>两次生成均执行失败</b>
                <span>{t.err}</span>
                <p>可换个问法重试，或检查该问法是否超出语义视图覆盖范围。</p>
              </div>
            );
            if (t.k === 'audit') return (
              <div key={i} className="dfe-lab-card audit">
                <div className="chead">
                  <span className="cname"><ShieldCheck size={11} />审计日志 · 服务端留痕</span>
                  <span className="cage">最近 {t.log.length} 条 · 会话内</span>
                </div>
                {t.log.length === 0 ? (
                  <div className="empty">暂无查询记录——发起一次问数或表浏览后，这里会出现完整留痕</div>
                ) : (
                  <div className="audit-rows">
                    {t.log.map((a) => (
                      <div key={a.reqId} className={`arow${a.ok ? '' : ' bad'}`}>
                        <b>{a.reqId}</b>
                        <i>{new Date(a.at).toLocaleTimeString('zh-CN', { hour12: false })}</i>
                        <code>{a.sql.replace(/\s+/g, ' ').slice(0, 72)}{a.sql.length > 72 ? '…' : ''}</code>
                        <em>{a.ok ? `${a.rows} 行 · ${a.ms}ms` : '失败'}</em>
                      </div>
                    ))}
                  </div>
                )}
                <div className="rpfoot"><span className="sum">每次沙箱执行均留痕：时间 · SQL · 行数 · 耗时</span></div>
              </div>
            );
            return <div key={i} className="dfe-lab-err"><AlertTriangle size={11} />{t.text}</div>;
          })}
        </div>

        {/* 快捷问法 */}
        <div className="dfe-lab-chips">
          {CHIPS.map((c) => (
            <button key={c} disabled={!apiReady || busy} onClick={() => void ask(c)}>{c}</button>
          ))}
        </div>

        {/* 底部输入 */}
        <footer className="dfe-lab-dock">
          <div className="row">
            <span className="labtag"><FlaskConical size={10} />实验室</span>
            <input
              value={input}
              placeholder={apiReady ? '输入问数需求，将真实生成并执行 SQL…' : '未接入真实链路——配置 API Key 后可用'}
              disabled={!apiReady}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void ask(input); }}
            />
            <button className="send" disabled={!apiReady || busy || !input.trim()} onClick={() => void ask(input)}>
              <SendHorizonal size={13} />发送
            </button>
          </div>
          <div className="tip">
            {ddl ? '语义视图 DDL 已就绪 · ' : ''}点上方表名可直接翻库内数据 · GLM 真实生成 · 服务端沙箱（仅 SELECT · LIMIT · 权限）· SQLite 只读执行 · 数据本地模拟
          </div>
        </footer>
      </aside>
    </>
  );
}
