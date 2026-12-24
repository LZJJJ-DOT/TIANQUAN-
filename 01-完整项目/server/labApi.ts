/**
 * 取数实验室 · Vite dev 中间件（服务端 SQL 沙箱）
 * - POST /api/lab/query  {sql}  → 白名单校验 → LIMIT 注入 → SQLite 只读执行 → 脱敏 → 返回
 * - GET  /api/lab/schema        → 语义视图 DDL（前端组装 NL2SQL 提示词用）
 * - GET  /api/lab/audit         → 最近审计记录
 * - POST /api/lab/reseed        → 删库重建（重置时间窗口径）
 *
 * 治理说明（演示形态）：
 * - 仅放行单条 SELECT/WITH；prepare 天然只编译首条语句，双保险
 * - 无 LIMIT 自动包一层 LIMIT 500（不改变语义，只限行数）
 * - 行级权限注入：生产形态为按安全上下文包 CTE 过滤（如分局=辖区），
 *   演示环境为全量口径，返回值里 permission 字段如实标注 'full'
 * - 身份证号在返回前统一脱敏（前6后4）
 */
import type { IncomingMessage } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';
import Database from 'better-sqlite3';
import { ensureDb, reseed, DB_PATH, DDL_TEXT } from './seedDb';

let qdb: Database.Database | null = null;
function db(): Database.Database {
  if (!qdb) {
    ensureDb();
    qdb = new Database(DB_PATH, { readonly: true, fileMustExist: true });
  }
  return qdb;
}
function closeDb(): void {
  if (qdb) { try { qdb.close(); } catch { /* 已关闭 */ } qdb = null; }
}

const FORBIDDEN =
  /\b(insert|update|delete|drop|alter|create|attach|detach|pragma|vacuum|reindex|grant|revoke|begin|commit|rollback)\b/i;
const stripComments = (sql: string) =>
  sql.replace(/--[^\n]*/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ');

const audit: { reqId: string; at: string; sql: string; ms: number; rows: number; ok: boolean }[] = [];
let seq = 0;
const nextReqId = () => `req-${String(++seq).padStart(4, '0')}`;

/** 身份证号脱敏（前6后4）；列名含 id_card 的列整体处理 */
function maskValue(col: string, v: unknown): unknown {
  if (typeof v !== 'string') return v;
  if (/id_card/i.test(col) || /^\d{17}[\dX]$/i.test(v)) {
    return v.length >= 10 ? `${v.slice(0, 6)}${'*'.repeat(8)}${v.slice(-4)}` : '***';
  }
  return v;
}

function handleQuery(rawSql: string) {
  const reqId = nextReqId();
  const t0 = Date.now();
  const clean = stripComments(rawSql).trim().replace(/;+\s*$/, '');
  const bad = (reason: string) => {
    audit.unshift({ reqId, at: new Date().toISOString(), sql: clean.slice(0, 200), ms: Date.now() - t0, rows: 0, ok: false });
    return { ok: false as const, error: reason, reqId };
  };
  if (!clean) return bad('SQL 为空');
  if (clean.includes(';')) return bad('仅允许单条查询语句（检测到多语句）');
  if (!/^(select|with)\b/i.test(clean)) return bad('仅允许 SELECT 查询（白名单）');
  if (FORBIDDEN.test(clean)) return bad(`包含禁用关键字：${clean.match(FORBIDDEN)?.[0]}`);

  const limited = /\blimit\s+\d/i.test(clean) ? clean : `SELECT * FROM (${clean}) _lab_q LIMIT 500`;
  let rows: Record<string, unknown>[];
  try {
    rows = db().prepare(limited).all() as Record<string, unknown>[];
  } catch (e) {
    audit.unshift({ reqId, at: new Date().toISOString(), sql: clean.slice(0, 200), ms: Date.now() - t0, rows: 0, ok: false });
    return { ok: false as const, error: e instanceof Error ? e.message : String(e), reqId };
  }
  const cols = rows.length ? Object.keys(rows[0]) : (db().prepare(limited).columns().map((c) => c.name) ?? []);
  const masked = rows.map((r) => {
    const o: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(r)) o[k] = maskValue(k, v);
    return o;
  });
  const ms = Date.now() - t0;
  audit.unshift({ reqId, at: new Date().toISOString(), sql: clean.slice(0, 200), ms, rows: masked.length, ok: true });
  return { ok: true as const, cols, rows: masked, ms, reqId, limitInjected: limited !== clean, permission: 'full' };
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let b = '';
    req.on('data', (c) => { b += c; });
    req.on('end', () => resolve(b));
  });
}
function json(res: import('node:http').ServerResponse, code: number, data: unknown) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

export function labApiPlugin(): Plugin {
  return {
    name: 'tianquan-lab-api',
    configureServer(server: ViteDevServer) {
      server.middlewares.use('/api/lab', (req, res, next) => {
        const url = (req.url ?? '').split('?')[0];
        if (req.method === 'GET' && url === '/schema') {
          ensureDb();
          return json(res, 200, { ddl: DDL_TEXT, tables: 6 });
        }
        if (req.method === 'GET' && url === '/audit') return json(res, 200, { log: audit.slice(0, 20) });
        if (req.method === 'POST' && url === '/reseed') {
          closeDb();
          try { reseed(); } catch { return json(res, 500, { ok: false, error: '重建失败：数据库文件被占用，请重启 dev server 后重试' }); }
          return json(res, 200, { ok: true });
        }
        if (req.method === 'POST' && url === '/query') {
          readBody(req).then((body) => {
            try {
              const { sql } = JSON.parse(body || '{}') as { sql?: string };
              if (!sql) return json(res, 400, { ok: false, error: '缺少 sql 字段' });
              return json(res, 200, handleQuery(sql));
            } catch {
              return json(res, 400, { ok: false, error: '请求体不是合法 JSON' });
            }
          });
          return;
        }
        next();
      });
    },
  };
}
