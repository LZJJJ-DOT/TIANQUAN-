import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Code2, FolderTree, FileCode2, FileText, Play, CheckCircle2, Loader2,
  Terminal, TestTube2, ShieldCheck, Sparkles, Bot, ChevronRight, ChevronDown, Send, Rocket, ArrowRight,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { AgentAvatar, StatusBadge, DemoBadge } from '../components/common';
import { highlightCode } from '../components/chat/Cards';

/* ============ 项目文件（模拟仓库） ============ */
interface RepoFile {
  path: string;
  name: string;
  lang: string;
  code: string;
  desc: string;
}

const FILES: Record<string, RepoFile> = {
  controller: {
    path: 'src/controllers/alertController.ts', name: 'alertController.ts', lang: 'TypeScript', desc: '警情统计接口（本次生成）',
    code: `import { Router, Request, Response } from 'express';
import { AlertService } from '../services/alertService';
import { validateDateRange } from '../middleware/validators';

const router = Router();
const alertService = new AlertService();

/**
 * 查询近 N 天警情趋势（默认 30 天）
 * GET /api/v1/alerts/trend?days=30&district=HD
 */
router.get('/trend', validateDateRange, async (req: Request, res: Response) => {
  const days = Math.min(Number(req.query.days) || 30, 90);
  const district = String(req.query.district || '');

  const trend = await alertService.getAlertTrend({ days, district });
  res.json({ code: 0, data: trend, message: 'ok' });
});

export default router;`,
  },
  service: {
    path: 'src/services/alertService.ts', name: 'alertService.ts', lang: 'TypeScript', desc: '警情服务层（本次生成）',
    code: `import { AlertDao } from '../dao/alertDao';

export interface TrendPoint {
  day: string;
  total: number;
  dispute: number;
  property: number;
}

export class AlertService {
  private dao = new AlertDao();

  /** 聚合近 N 天警情趋势，按日返回 */
  async getAlertTrend(opts: { days: number; district?: string }): Promise<TrendPoint[]> {
    const rows = await this.dao.queryDailyTrend(opts);
    return rows.map((r) => ({
      day: r.day,
      total: Number(r.total),
      dispute: Number(r.dispute),
      property: Number(r.property),
    }));
  }
}`,
  },
  dao: {
    path: 'src/dao/alertDao.ts', name: 'alertDao.ts', lang: 'TypeScript', desc: '数据访问层（本次生成 SQL）',
    code: `import { pool } from '../db';

export class AlertDao {
  /** 近 N 天警情按日聚合（经 FDE 统一数据空间路由） */
  async queryDailyTrend(opts: { days: number; district?: string }) {
    const sql = \`
      SELECT DATE(event_time) AS day,
             COUNT(*)                          AS total,
             SUM(event_type = '纠纷类')         AS dispute,
             SUM(event_type = '侵财类')         AS property
      FROM unified_space.police_event
      WHERE event_time >= CURRENT_DATE - INTERVAL :days DAY
        AND (:district = '' OR district_code = :district)
      GROUP BY day ORDER BY day\`;
    return pool.query(sql, opts);
  }
}`,
  },
  test: {
    path: 'tests/alertTrend.test.ts', name: 'alertTrend.test.ts', lang: 'TypeScript', desc: '接口测试（本次生成）',
    code: `import { createTestClient } from '../src/testHelpers';

// 测试客户端仅指向本仓库本地 app 实例（演示）
const client = createTestClient();

describe('GET /api/v1/alerts/trend', () => {
  it('returns 30 days trend by default', async () => {
    const res = await client.get('/alerts/trend');
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
    expect(res.body.data).toHaveLength(30);
  });

  it('rejects days > 90', async () => {
    const res = await client.get('/alerts/trend?days=365');
    expect(res.status).toBe(400);
  });

  it('filters by district code', async () => {
    const res = await client.get('/alerts/trend?district=HD');
    expect(res.status).toBe(200);
    res.body.data.forEach((p: any) => expect(p.total).toBeGreaterThanOrEqual(0));
  });
});`,
  },
  apiDoc: {
    path: 'docs/api.md', name: 'api.md', lang: 'Markdown', desc: '接口文档（本次生成）',
    code: `# 警情趋势接口文档

## GET /api/v1/alerts/trend

查询近 N 天警情趋势（按日聚合）。

| 参数 | 类型 | 必填 | 说明 |
| ---- | ---- | ---- | ---- |
| days | int | 否 | 天数，默认 30，最大 90 |
| district | string | 否 | 行政区划代码，如 HD |

### 响应示例
\`\`\`json
{ "code": 0, "data": [{ "day": "2026-09-17", "total": 52, "dispute": 16, "property": 11 }] }
\`\`\`

> 数据来源：FDE 统一数据空间 unified_space.police_event（演示）`,
  },
  readme: {
    path: 'README.md', name: 'README.md', lang: 'Markdown', desc: '项目说明',
    code: `# 警情分析系统（模拟仓库）

演示用模拟项目，由 Zcode 智能研发助手维护。

- 技术栈：Node.js / Express / TypeScript / MySQL
- 数据访问：经 FDE 统一数据空间路由
- 测试：Jest + Supertest，覆盖率 87%`,
  },
  agentYaml: {
    path: 'agents/repeat-alert-agent.yaml', name: 'repeat-alert-agent.yaml', lang: 'YAML', desc: '智能体定义（本次生成）',
    code: `apiVersion: agent.platform/v1
kind: Agent
metadata:
  name: repeat-alert-analyst
  displayName: 重复警情分析助手
  category: business
  version: v1.0
spec:
  model: glm-5.3
  systemPrompt: |
    你是重复警情分析专家。按主体/地点/时间窗口
    计算相似度并聚类为警情簇……（共1286字）
  skills:
    - repeat-detect        # 重复警情识别
    - alert-history        # 历史警情查询
    - repeat-alert-report  # 专项报告生成
  tools:
    - Database Query
    - Report Generator
  ui:
    views: ["cluster-timeline", "repeat-heatmap"]
  mockData:
    alerts: 150
    clusters: 12
  release:
    requireEvaluation: true
    minCompleteness: 90`,
  },
  agentPrompt: {
    path: 'agents/repeat-alert.prompt.md', name: 'repeat-alert.prompt.md', lang: 'Markdown', desc: 'System Prompt（本次生成）',
    code: `# 重复警情分析助手 · System Prompt（摘要）

## 角色定位
你是重复警情分析专家，服务于公安业务人员。

## 工作规则
1. 输入警情列表时，按主体 / 地点 / 时间窗口三要素计算相似度；
2. 将相似警情聚类为"警情簇"，输出簇编号、涉及警情、重复模式；
3. 对重复次数 ≥ 3 或情绪升级的簇，标记"建议关注"；
4. 全部结论必须附数据来源（警情编号），禁止推测性定性；
5. 禁止输出任何真实个人信息，统一使用脱敏称谓。

## 输出格式
警情簇清单（表格）+ 升级风险评估 + 专项报告入口。`,
  },
};

/* ============ 两种研发任务 ============ */
interface ZcodeStep {
  name: string;
  desc: string;
  output: string;
  fileKey?: string;
  icon: typeof Code2;
}

const TASK_API: { title: string; prompt: string; steps: ZcodeStep[] } = {
  title: '开发警情趋势查询接口',
  prompt: '帮我开发一个查询近30天警情趋势的接口。',
  steps: [
    { name: '需求分析', desc: '识别接口目标、参数与响应结构', output: '产出技术需求：RESTful 接口 · 按日聚合 · 支持区划过滤', icon: FileText },
    { name: '项目理解', desc: '扫描仓库结构与编码规范', output: '识别 Express + TS 分层架构（controller/service/dao）', icon: FolderTree },
    { name: '读取接口规范', desc: '加载团队接口设计规范', output: '匹配统一响应结构 { code, data, message } 与参数校验中间件', icon: Terminal },
    { name: '生成代码', desc: '按仓库规范生成三层代码', output: '生成 alertController.ts / alertService.ts / alertDao.ts', fileKey: 'controller', icon: Code2 },
    { name: '生成测试', desc: '生成接口测试用例', output: '生成 3 个测试用例：默认30天 / days越界 / 区划过滤', fileKey: 'test', icon: TestTube2 },
    { name: '代码检查', desc: '静态检查与安全扫描', output: '0 Error / 0 Warning · SQL 参数化校验通过', icon: ShieldCheck },
    { name: '生成文档', desc: '生成接口文档', output: '更新 docs/api.md，含参数表与响应示例', fileKey: 'apiDoc', icon: FileText },
  ],
};

const TASK_AGENT: { title: string; prompt: string; steps: ZcodeStep[] } = {
  title: '创建重复警情分析 Agent',
  prompt: '帮我创建一个新的重复警情分析 Agent。',
  steps: [
    { name: '需求理解', desc: '解析智能体能力需求', output: '识别核心能力：重复识别 / 聚合成簇 / 专项报告', icon: FileText },
    { name: '提示词工程', desc: '设计 System Prompt', output: '生成 1,286 字 System Prompt，内置脱敏与引用规则', fileKey: 'agentPrompt', icon: Code2 },
    { name: 'Skill 编排', desc: '从 Skill 库选择并编排能力', output: '重复警情识别 + 历史警情查询 + 专项报告生成', icon: FolderTree },
    { name: '工具与模型配置', desc: '绑定工具与模型', output: 'Database Query · Report Generator · GLM-5.3', icon: Terminal },
    { name: 'UI 与 Mock 配置', desc: '生成专属视图与演示数据', output: '警情簇时间轴 + 重复热力图 · 内置 150 条模拟警情', icon: Code2 },
    { name: '智能体定义打包', desc: '生成标准定义文件', output: '生成 agents/repeat-alert-agent.yaml', fileKey: 'agentYaml', icon: FileText },
    { name: '联调验证', desc: '沙箱联调与自动评测', output: '单测 6/6 通过 · 完整性 94 分，达到发布标准', icon: TestTube2 },
  ],
};

type RunState = { taskKey: 'api' | 'agent' | null; step: number; done: boolean };

export default function ZcodeDev() {
  const { agents, publishAgent, toast, setPage, setDetailAgentId, playTask } = useApp();
  const [activeFile, setActiveFile] = useState<keyof typeof FILES>('readme');
  const [openFolders, setOpenFolders] = useState<string[]>(['src', 'tests', 'docs', 'agents']);
  const [run, setRun] = useState<RunState>({ taskKey: null, step: -1, done: false });
  const [published, setPublished] = useState(false);
  const timer = useRef<number | null>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const zcode = agents.find((a) => a.id === 'zcode')!;

  const taskDef = run.taskKey === 'api' ? TASK_API : run.taskKey === 'agent' ? TASK_AGENT : null;

  const startTask = (key: 'api' | 'agent') => {
    if (timer.current) window.clearInterval(timer.current);
    setPublished(false);
    setRun({ taskKey: key, step: 0, done: false });
    let i = 0;
    timer.current = window.setInterval(() => {
      i += 1;
      if (i >= (key === 'api' ? TASK_API.steps.length : TASK_AGENT.steps.length)) {
        setRun({ taskKey: key, step: i, done: true });
        if (timer.current) window.clearInterval(timer.current);
        toast('✅ Zcode 研发任务完成');
      } else {
        setRun({ taskKey: key, step: i, done: false });
      }
    }, 1400);
  };

  useEffect(() => () => { if (timer.current) window.clearInterval(timer.current); }, []);

  /* 步骤推进时切换到该步骤产物文件 */
  useEffect(() => {
    if (!taskDef || run.step < 0) return;
    const st = taskDef.steps[Math.min(run.step, taskDef.steps.length - 1)];
    if (st?.fileKey) setActiveFile(st.fileKey as keyof typeof FILES);
  }, [run.step, taskDef]);

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: 'smooth' });
  }, [run.step, run.done]);

  const file = FILES[activeFile];
  const highlighted = useMemo(() => highlightCode(file.code), [file.code]);

  const doPublish = () => {
    publishAgent('repeat-alert');
    setPublished(true);
    toast('🚀 「重复警情分析助手」已发布至智能体广场');
  };

  return (
    <div className="flex h-full min-h-0 gap-3 p-3">
      {/* ============ 左：项目目录 ============ */}
      <div className="flex w-[248px] shrink-0 flex-col rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-4 py-3">
          <div className="flex items-center gap-2">
            <FolderTree size={15} className="text-primary-600" />
            <span className="text-[13.5px] font-bold text-slate-800">警情分析系统</span>
          </div>
          <div className="mt-0.5 text-[10.5px] text-slate-400">模拟仓库 · 由 Zcode 维护</div>
        </div>
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2 py-2 text-[12px]">
          {[
            { name: 'src', children: ['controller', 'service', 'dao'] },
            { name: 'tests', children: ['test'] },
            { name: 'docs', children: ['apiDoc'] },
            { name: 'agents', children: ['agentYaml', 'agentPrompt'] },
            { name: '', children: ['readme'] },
          ].map((folder) => {
            const open = folder.name === '' || openFolders.includes(folder.name);
            return (
              <div key={folder.name || 'root'} className="mb-0.5">
                {folder.name && (
                  <button
                    onClick={() => setOpenFolders((f) => (open ? f.filter((x) => x !== folder.name) : [...f, folder.name]))}
                    className="flex w-full items-center gap-1 rounded px-1.5 py-1 text-slate-500 hover:bg-slate-50"
                  >
                    {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                    <span className="font-mono">{folder.name}/</span>
                  </button>
                )}
                {open &&
                  folder.children.map((k) => {
                    const f = FILES[k];
                    const active = activeFile === k;
                    const isGen = taskDef?.steps.some((s) => s.fileKey === k) && run.step >= 0;
                    return (
                      <button
                        key={k}
                        onClick={() => setActiveFile(k as keyof typeof FILES)}
                        className={`flex w-full items-center gap-1.5 rounded px-2 py-1 text-left transition ${
                          active ? 'bg-primary-50 text-primary-700' : 'text-slate-600 hover:bg-slate-50'
                        } ${folder.name ? 'ml-3' : ''}`}
                      >
                        {f.name.endsWith('.md') ? <FileText size={12} className="shrink-0 text-slate-400" /> : <FileCode2 size={12} className="shrink-0 text-slate-400" />}
                        <span className="truncate font-mono text-[11.5px]">{f.name}</span>
                        {isGen && <Sparkles size={10} className="ml-auto shrink-0 text-amber-500" />}
                      </button>
                    );
                  })}
              </div>
            );
          })}
        </div>
        <div className="border-t border-slate-100 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[10.5px] text-slate-400">
            <ShieldCheck size={11} className="text-emerald-500" /> 主分支 · 工作区干净
          </div>
        </div>
      </div>

      {/* ============ 中：代码 ============ */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5">
          <Code2 size={15} className="text-primary-600" />
          <span className="font-mono text-[12.5px] font-semibold text-slate-700">{file.path}</span>
          {taskDef?.steps.some((s) => s.fileKey === activeFile) && run.step >= 0 && (
            <StatusBadge tone="amber">Zcode 生成</StatusBadge>
          )}
          <span className="ml-auto text-[10.5px] text-slate-400">{file.desc}</span>
        </div>
        <div className="scrollbar-thin min-h-0 flex-1 overflow-auto bg-slate-50/50">
          <div className="flex min-h-full">
            <div className="select-none border-r border-slate-100 bg-slate-50 px-2.5 py-3 text-right font-mono text-[11px] leading-[1.65] text-slate-300">
              {file.code.split('\n').map((_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <pre className="flex-1 px-4 py-3 font-mono text-[11.5px] leading-[1.65] text-slate-700">
              {highlighted.map((n, i) => (
                <span key={i} className="[&_.text-slate-300]:text-slate-600">{n}</span>
              ))}
            </pre>
          </div>
        </div>
        <div className="flex items-center gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-1.5 font-mono text-[10.5px] text-slate-400">
          <span>{file.lang}</span>
          <span>UTF-8</span>
          <span>LF</span>
          <span className="ml-auto">{file.code.split('\n').length} 行</span>
        </div>
      </div>

      {/* ============ 右：Zcode Agent ============ */}
      <div className="flex w-[400px] shrink-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
          <AgentAvatar agent={zcode} size={38} showStatus />
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-bold text-slate-800">公安研发助手 Zcode</div>
            <div className="text-[11px] text-slate-400">需求 → 代码 → 测试 → 文档 → 智能体</div>
          </div>
          <DemoBadge />
        </div>

        {/* 任务入口 */}
        <div className="space-y-1.5 border-b border-slate-100 px-3.5 py-3">
          <div className="text-[11px] font-semibold text-slate-400">模拟研发任务</div>
          {([['api', TASK_API], ['agent', TASK_AGENT]] as const).map(([k, t]) => (
            <button
              key={k}
              onClick={() => startTask(k)}
              disabled={run.taskKey !== null && !run.done}
              className="flex w-full items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-left transition hover:border-primary-300 hover:bg-primary-50/40 disabled:opacity-50"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-600 text-white">
                <Play size={12} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12.5px] font-semibold text-slate-700">{t.title}</div>
                <div className="truncate text-[10.5px] text-slate-400">「{t.prompt}」</div>
              </div>
            </button>
          ))}
        </div>

        {/* 对话区 */}
        <div ref={chatRef} className="scrollbar-thin min-h-0 flex-1 space-y-3 overflow-y-auto bg-[#F7F9FC] px-3.5 py-3">
          <div className="flex justify-center">
            <span className="rounded-full bg-slate-200/70 px-3 py-1 text-[10px] text-slate-400">Zcode 智能研发会话 · 演示</span>
          </div>

          {taskDef ? (
            <>
              <div className="flex justify-end">
                <div className="max-w-[85%] rounded-xl rounded-tr-sm bg-primary-600 px-3 py-2 text-[12.5px] leading-5 text-white">
                  {taskDef.prompt}
                </div>
              </div>
              <AgentMsg>
                <p className="text-[12.5px] leading-5 text-slate-700">
                  收到。我将按研发流程执行：{taskDef.steps.map((s) => s.name).join(' → ')}。
                </p>
              </AgentMsg>
              {taskDef.steps.slice(0, run.step + 1).map((s, i) => {
                const st = run.step > i || run.done ? 'done' : run.step === i ? 'running' : 'pending';
                if (st === 'pending') return null;
                return (
                  <AgentMsg key={s.name}>
                    <div className={`rounded-xl border px-3 py-2.5 transition-colors ${st === 'running' ? 'border-primary-200 bg-primary-50/40' : 'border-slate-200 bg-white'}`}>
                      <div className="flex items-center gap-2">
                        <span className={`flex h-6 w-6 items-center justify-center rounded-lg ${st === 'done' ? 'bg-emerald-100 text-emerald-600' : 'bg-primary-600 text-white'}`}>
                          {st === 'done' ? <CheckCircle2 size={13} /> : <Loader2 size={12} className="animate-spin" />}
                        </span>
                        <span className="text-[12.5px] font-bold text-slate-700">
                          {i + 1}. {s.name}
                        </span>
                        {st === 'done' && <span className="text-[10px] text-emerald-500">完成</span>}
                      </div>
                      <div className="mt-1.5 pl-8 text-[11.5px] leading-5 text-slate-500">{s.desc}</div>
                      {st === 'done' && (
                        <div className="mt-1.5 ml-8 rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[10.5px] leading-4 text-emerald-700">
                          ✔ {s.output}
                        </div>
                      )}
                    </div>
                  </AgentMsg>
                );
              })}
              {run.done && (
                <AgentMsg>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-3.5 py-3">
                    <div className="flex items-center gap-1.5 text-[13px] font-bold text-emerald-700">
                      <CheckCircle2 size={15} /> 研发任务完成
                    </div>
                    <p className="mt-1 text-[12px] leading-5 text-slate-600">
                      {run.taskKey === 'api'
                        ? '接口代码、测试与文档已提交至工作区，可通过 Code Runner 运行测试（演示）。'
                        : '智能体定义包已生成并通过自动评测（完整性 94 分），可发布至智能体广场。'}
                    </p>
                    {run.taskKey === 'agent' && (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {!published ? (
                          <button onClick={doPublish} className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-violet-700">
                            <Rocket size={13} /> 发布到智能体广场
                          </button>
                        ) : (
                          <button
                            onClick={() => { setDetailAgentId('repeat-alert'); setPage('agents'); }}
                            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-emerald-700"
                          >
                            <ArrowRight size={13} /> 已发布 · 去智能体广场查看
                          </button>
                        )}
                        <button
                          onClick={() => playTask('task-demo5')}
                          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-600 hover:bg-slate-50"
                        >
                          <Bot size={13} /> 在天权助手回放此过程
                        </button>
                      </div>
                    )}
                  </div>
                </AgentMsg>
              )}
            </>
          ) : (
            <AgentMsg>
              <p className="text-[12.5px] leading-5 text-slate-700">
                你好，我是 Zcode 研发助手。我可以：
                <br />· 开发业务接口与功能代码（含测试与文档）
                <br />· 创建新的公安智能体并发布到广场
                <br />
                <span className="text-slate-400">Zcode 负责「造智能体」，AutoClaw 负责「用智能体」。请从上方选择模拟任务开始。</span>
              </p>
            </AgentMsg>
          )}
        </div>

        <div className="border-t border-slate-100 px-3.5 py-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[12px] text-slate-400">
            <Send size={13} />
            输入研发需求…（演示环境请使用上方预设任务）
          </div>
        </div>
      </div>
    </div>
  );
}

function AgentMsg({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2 pr-4">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-slate-700 to-slate-500 text-white">
        <Code2 size={13} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="mb-0.5 text-[11px] font-semibold text-slate-500">Zcode 研发 Agent</div>
        {children}
      </div>
    </div>
  );
}
