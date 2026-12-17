import type { Tool } from '../types';

const T = (id: string, name: string, desc: string, calls: number, boundSkillCount: number): Tool => ({
  id,
  name,
  desc,
  calls,
  boundSkillCount,
  status: 'connected',
});

export const TOOLS: Tool[] = [
  T('t-db-query', 'Database Query', '模拟数据库查询执行器，支持警情库/案件库/人员库/车辆库等跨库检索', 12840, 18),
  T('t-doc-search', 'Document Search', '文档全文检索引擎，支持 PDF/Word/扫描件检索', 6820, 6),
  T('t-kb', 'Knowledge Base', '知识库检索工具，对接法规库与业务规范库', 9460, 10),
  T('t-web-search', 'Web Search', '网络公开信息检索（演示环境为模拟结果）', 3240, 2),
  T('t-ocr', 'OCR', '光学文字识别，支持印刷体与手写体', 5120, 3),
  T('t-asr', 'ASR', '语音识别转写，支持中文方言口音', 2380, 2),
  T('t-video', 'Video Analysis', '视频分析引擎：抽帧/目标检测/事件检测/跟踪', 11460, 14),
  T('t-gis', 'GIS', '地理信息服务：地址归一/坐标解析/空间分析', 4180, 5),
  T('t-report-gen', 'Report Generator', '标准文书报告生成器，内置公安业务模板 32 套', 7650, 11),
  T('t-code-runner', 'Code Runner', '代码执行沙箱，支持构建/测试/静态检查', 8940, 9),
  T('t-api-caller', 'API Caller', '外部接口调用网关（演示环境返回模拟数据）', 2130, 2),
  T('t-dataviz', 'Data Visualization', '图表渲染引擎，支持 20+ 图表类型', 8320, 10),
  T('t-vector-store', 'Vector Store', '向量数据库，支持语义检索与重排', 10680, 12),
  T('t-file-parser', 'File Parser', '多格式文件解析器（docx/pdf/xlsx/ofd）', 9260, 6),
  T('t-scheduler', 'Task Scheduler', '任务调度器，负责多 Agent 任务编排与重试', 15620, 1),
];
