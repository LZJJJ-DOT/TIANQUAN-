import type { Tool } from '../types';

const T = (id: string, name: string, desc: string, calls: number, boundSkillCount: number, def: Tool['def']): Tool => ({
  id, name, desc, calls, boundSkillCount, def, status: 'connected',
});

const SCH = (o: object) => JSON.stringify(o, null, 2);

export const TOOLS: Tool[] = [
  T('t-db-query', 'Database Query', '模拟数据库查询执行器，支持警情库/案件库/人员库/车辆库等跨库检索', 12840, 18, {
    kind: 'schema',
    description: '在 DFE 统一数据空间执行 SQL（自然语言转查询 Skill 生成）。执行前由规则引擎确定性注入提问人行级/列级权限；所有执行计划落审计日志，保证可溯源。',
    schema: SCH({
      name: 'db_query', description: '执行只读 SQL 并返回行集',
      parameters: {
        type: 'object',
        properties: {
          sql: { type: 'string', description: '只读 SELECT 语句（禁止 DDL/DML）' },
          max_rows: { type: 'integer', default: 200, maximum: 1000 },
        },
        required: ['sql'],
      },
      returns: { columns: ['string'], rows: ['array'] },
    }),
    program: [
      'def db_query(sql, max_rows=200, ctx):',
      '    sql = rule_engine.inject_row_policy(sql, ctx.principal)  # 行级权限注入',
      '    sql = rule_engine.drop_columns(sql, ctx.column_grants)   # 列级裁剪',
      '    plan = audit.begin(sql, ctx.principal)',
      '    rows = dfe.execute(sql, limit=max_rows)',
      '    audit.commit(plan, rows.n)',
      '    return {"columns": rows.columns, "rows": rows.data}',
    ].join('\n'),
  }),
  T('t-doc-search', 'Document Search', '文档全文检索引擎，支持 PDF/Word/扫描件检索', 6820, 6, {
    kind: 'schema',
    description: '对案件卷宗与公文做全文检索，返回命中片段与出处页码，供引用校验回链。',
    schema: SCH({
      name: 'doc_search', description: '全文检索并返回命中片段',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string' }, scope: { type: 'string', enum: ['case', 'doc', 'all'], default: 'all' },
          top_k: { type: 'integer', default: 8 },
        },
        required: ['query'],
      },
    }),
    program: [
      'def doc_search(query, scope="all", top_k=8):',
      '    hits = index.lookup(tokenize(query), scope=scope)',
      '    hits = rerank(hits, query)[:top_k]',
      '    return [{"doc": h.doc, "page": h.page, "snippet": h.text} for h in hits]',
    ].join('\n'),
  }),
  T('t-kb', 'Knowledge Base', '知识库检索工具，对接法规库与业务规范库', 9460, 10, {
    kind: 'schema',
    description: '按库检索法规条文与业务规范，返回条文原文与版本号；引用必须带库与条款号，供程序化硬指标对库校验。',
    schema: SCH({
      name: 'kb_search', description: '知识库条文检索',
      parameters: {
        type: 'object',
        properties: {
          kb: { type: 'string', enum: ['kb-law', 'kb-spec', 'kb-guide', 'kb-case', 'kb-doc'] },
          q: { type: 'string' }, article: { type: 'string', description: '条款号精确命中，如 第58条' },
        },
        required: ['q'],
      },
    }),
    program: [
      'def kb_search(q, kb=None, article=None):',
      '    if article:  # 条款号优先精确命中，避免语义漂移',
      '        return kb.fetch_article(kb, article, require_current=True)',
      '    return kb.semantic(q, kb=kb, top_k=5, with_version=True)',
    ].join('\n'),
  }),
  T('t-web-search', 'Web Search', '网络公开信息检索（演示环境为模拟结果）', 3240, 2, {
    kind: 'schema',
    description: '公开网络信息检索，仅用于公开渠道佐证；结果必须标注来源与时间，禁止作为执法依据直接引用。',
    schema: SCH({ name: 'web_search', parameters: { type: 'object', properties: { q: { type: 'string' }, fresh_days: { type: 'integer', default: 30 } }, required: ['q'] } }),
    program: 'def web_search(q, fresh_days=30):\n    rs = gateway.search(q, freshness=fresh_days)\n    return [{"title": r.title, "url": r.url, "date": r.date} for r in rs]',
  }),
  T('t-ocr', 'OCR', '光学文字识别，支持印刷体与手写体', 5120, 3, {
    kind: 'schema',
    description: '图片/扫描件文字识别，输出结构化文本与置信度；低置信区块标记人工复核。',
    schema: SCH({ name: 'ocr', parameters: { type: 'object', properties: { image: { type: 'string', description: '素材库文件引用' }, lang: { type: 'string', default: 'zh' } }, required: ['image'] } }),
    program: 'def ocr(image, lang="zh"):\n    r = engine.recognize(resolve(image), lang=lang)\n    return {"text": r.text, "blocks": [{"box": b.box, "conf": b.conf} for b in r.blocks]}',
  }),
  T('t-asr', 'ASR', '语音识别转写，支持中文方言口音', 2380, 2, {
    kind: 'schema',
    description: '录音文件转写为带时间戳文本；实时流式转写由百炼 Provider 的千问 ASR Realtime 通道承担（本工具处理离线文件）。',
    schema: SCH({ name: 'asr', parameters: { type: 'object', properties: { audio: { type: 'string', description: '素材库音频引用' }, diarize: { type: 'boolean', default: true } }, required: ['audio'] } }),
    program: 'def asr(audio, diarize=True):\n    r = engine.transcribe(resolve(audio), diarize=diarize)\n    return {"text": r.text, "segments": [{"t0": s.t0, "t1": s.t1, "text": s.text, "speaker": s.spk} for s in r.segments]}',
  }),
  T('t-video', 'Video Analysis', '视频分析引擎：抽帧/目标检测/事件检测/跟踪', 11460, 14, {
    kind: 'schema',
    description: '监控视频结构化：抽帧 + 目标检测 + 事件识别（聚集/快速移动/徘徊）+ 跨帧跟踪，输出事件时间轴；每个事件带帧证据引用供抽检复核。',
    schema: SCH({
      name: 'video_analyze', description: '视频事件检测与时间轴生成',
      parameters: {
        type: 'object',
        properties: {
          video: { type: 'string' }, events: { type: 'array', items: { type: 'string', enum: ['gather', 'fast_move', 'loiter', 'fall'] } },
          min_conf: { type: 'number', default: 0.6 },
        },
        required: ['video'],
      },
    }),
    program: [
      'def video_analyze(video, events, min_conf=0.6):',
      '    frames = sampler.sample(resolve(video), fps=2)',
      '    dets = [detector.run(f) for f in frames]',
      '    timeline = tracker.to_events(dets, kinds=events, min_conf=min_conf)',
      '    return [{"t": e.t, "kind": e.kind, "conf": e.conf, "frame_ref": e.frame_id} for e in timeline]',
    ].join('\n'),
  }),
  T('t-gis', 'GIS', '地理信息服务：地址归一/坐标解析/空间分析', 4180, 5, {
    kind: 'schema',
    description: '地址归一化、坐标解析与时空碰撞（同点位/同轨迹）；行政区按市民政局标准区划匹配。',
    schema: SCH({ name: 'gis_resolve', parameters: { type: 'object', properties: { text: { type: 'string', description: '地址或地名' }, op: { type: 'string', enum: ['geocode', 'normalize', 'nearby'] } }, required: ['text'] } }),
    program: 'def gis_resolve(text, op="geocode"):\n    g = gazetteer.match(text)          # 标准区划归一\n    return {"name": g.name, "district": g.district, "lng": g.lng, "lat": g.lat, "op": op}',
  }),
  T('t-report-gen', 'Report Generator', '标准文书报告生成器，内置公安业务模板 32 套', 7650, 11, {
    kind: 'schema',
    description: '按公安文书模板渲染报告（情况报告/专项分析/研判纪要），输出章节结构与引用清单；所有数字必须带来源引用，缺引用即拒绝渲染。',
    schema: SCH({
      name: 'report_render', description: '模板化文书生成',
      parameters: {
        type: 'object',
        properties: {
          template: { type: 'string', description: '模板 ID，如 situation_report' },
          sections: { type: 'array', items: { type: 'string' } }, citations: { type: 'array', items: { type: 'string' } },
        },
        required: ['template'],
      },
    }),
    program: [
      'def report_render(template, sections, citations):',
      '    for c in citations:',
      '        assert ledger.verify(c), f"引用缺失: {c}"   # 无引用不出数',
      '    doc = tpl(template).fill(sections, citations)',
      '    return {"doc_id": doc.id, "outline": doc.outline, "missing_refs": []}',
    ].join('\n'),
  }),
  T('t-code-runner', 'Code Runner', '代码执行沙箱，支持构建/测试/静态检查', 8940, 9, {
    kind: 'bash',
    description: '受控沙箱内执行构建/测试/静态检查（vibe-coding 交付自检用它跑单测）。无外网、只读挂载工作区、超时熔断，资源用量上限固定。',
    program: [
      '#!/usr/bin/env bash',
      '# sandbox: no-network · read-only workspace · cpu 2 核 / mem 1G · timeout 120s',
      'set -euo pipefail',
      'cd /workspace',
      'python -m pytest tests/ -q --maxfail=1 --junitxml=report.xml',
      'python -m mypy server/ --ignore-missing-imports || true',
      'echo "TESTS_DONE rc=$?"',
    ].join('\n'),
  }),
  T('t-api-caller', 'API Caller', '外部接口调用网关（演示环境返回模拟数据）', 2130, 2, {
    kind: 'schema',
    description: '统一出口调用业务系统接口：白名单域 + 固定超时 + 用量上报；演示环境返回录制回放数据。',
    schema: SCH({ name: 'api_call', parameters: { type: 'object', properties: { url: { type: 'string' }, method: { type: 'string', enum: ['GET', 'POST'] }, body: { type: 'object' } }, required: ['url'] } }),
    program: 'def api_call(url, method="GET", body=None):\n    assert whitelist.match(url), "目标不在白名单"\n    r = gateway.request(url, method, body, timeout=8)\n    usage.report(url, r.elapsed_ms)\n    return {"status": r.status, "json": r.json}',
  }),
  T('t-dataviz', 'Data Visualization', '图表渲染引擎，支持 20+ 图表类型', 8320, 10, {
    kind: 'schema',
    description: '把查询结果渲染为趋势/对比图表（报告内嵌），图表数据与 SQL 结果集一一对应，防止图文不一致。',
    schema: SCH({ name: 'render_chart', parameters: { type: 'object', properties: { type: { type: 'string', enum: ['line', 'bar', 'pie'] }, data: { type: 'array' }, x: { type: 'string' }, y: { type: 'string' } }, required: ['data', 'x', 'y'] } }),
    program: 'def render_chart(data, x, y, type="line"):\n    assert all(y in row for row in data), "缺列"\n    return {"type": type, "points": data, "checksum": hash(json.dumps(data))}',
  }),
  T('t-vector-store', 'Vector Store', '向量数据库，支持语义检索与重排', 10680, 12, {
    kind: 'schema',
    description: '语义向量检索（卷宗/条文/历史任务），支持混合检索与重排；相似历史任务命中后可直接带出当时的黄金样本。',
    schema: SCH({ name: 'vec_search', parameters: { type: 'object', properties: { text: { type: 'string' }, k: { type: 'integer', default: 10 }, rerank: { type: 'boolean', default: true } }, required: ['text'] } }),
    program: 'def vec_search(text, k=10, rerank=True):\n    q = embed(text)\n    cands = store.ann(q, k * 3, filter="not retired")\n    return rerank(cands, q)[:k] if rerank else cands[:k]',
  }),
  T('t-file-parser', 'File Parser', '多格式文件解析器（docx/pdf/xlsx/ofd）', 9260, 6, {
    kind: 'schema',
    description: '卷宗素材解析为结构化文本/表格，保留页码与原件指纹，供全文检索与引用校验使用。',
    schema: SCH({ name: 'parse_file', parameters: { type: 'object', properties: { file: { type: 'string', description: '素材库文件引用' } }, required: ['file'] } }),
    program: 'def parse_file(file):\n    f = resolve(file)\n    doc = parser.for_suffix(f.suffix)(f)\n    return {"text": doc.text, "tables": doc.tables, "pages": doc.pages, "fp": f.fingerprint}',
  }),
  T('t-scheduler', 'Task Scheduler', '任务调度器，负责多 Agent 任务编排与重试', 15620, 1, {
    kind: 'schema',
    description: '子任务编排：依赖图调度、失败重试、超时熔断；任务轨迹完整落库，是回放与评测采集的底座。',
    schema: SCH({
      name: 'schedule', description: '提交子任务 DAG',
      parameters: {
        type: 'object',
        properties: {
          dag: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, deps: { type: 'array', items: { type: 'string' } }, agent: { type: 'string' } } } },
          max_retry: { type: 'integer', default: 2 },
        },
        required: ['dag'],
      },
    }),
    program: [
      'def schedule(dag, max_retry=2):',
      '    g = DAG(dag).validate()               # 环检测',
      '    for node in g.topo():',
      '        g.await_deps(node) or raise Skip(node)',
      '        run(node.agent, node.input, retry=max_retry, fuse=timeout(300))',
      '    trace.commit(g.spans())               # 轨迹落库（评测采集用）',
    ].join('\n'),
  }),
];
