/**
 * 取数实验室 · 语义层数据库种子生成器（确定性 · 演示数据）
 * - 合规红线：全部为本地模拟数据，不含任何真实公安数据
 * - 生成 .demo-data/tianquan.db；Vite 中间件首次收到 /api/lab/* 请求时自动建库
 * - 口径对齐演示剧本：海淀·纠纷·近30天=47、中关村南二街8号院重复报警3次、
 *   张三 ENT_P_001204 = 人员档案 + 警情报案人 + 案件嫌疑人 + 车主 + 过车轨迹闭环
 */
import Database from 'better-sqlite3';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const DB_PATH = join(process.cwd(), '.demo-data', 'tianquan.db');

/** 给 NL2SQL 模型看的语义视图 DDL（含中文语义注释 = 语义层的"语义"） */
export const DDL_TEXT = `-- 统一语义空间 · 语义视图子集（SQLite · 演示环境 · 本地模拟数据）
CREATE TABLE alarm_view (              -- 警情视图（110 接处警）
  id INTEGER PRIMARY KEY,
  time TEXT,                           -- 接警时间 'YYYY-MM-DD HH:MM:SS'
  district TEXT,                       -- 区，如 '海淀区'
  street TEXT,                         -- 街道，如 '中关村街道'
  location TEXT,                       -- 点位详址（区+街道+详址）
  type TEXT,                           -- 警情大类：纠纷/盗窃/扰序/诈骗/求助/交通/伤害
  subtype TEXT,                        -- 警情小类，如 '邻里纠纷'
  level TEXT,                          -- 等级：一般/较大/重大
  status TEXT,                         -- 状态：已办结/办理中/已归档
  reporter_name TEXT,                  -- 报警人姓名
  reporter_entity_id TEXT,             -- 报警人统一实体ID（NULL=尚未实体对齐）
  sources TEXT                         -- 记录级血缘：dispatch_record+alert_call_log（巡逻发现无通话则仅 dispatch_record）
);
CREATE TABLE person_view (             -- 人员视图（统一实体档案）
  entity_id TEXT PRIMARY KEY,          -- 统一实体ID，如 'ENT_P_001204'
  name TEXT,
  id_card TEXT,                        -- 身份证号（服务端返回前脱敏）
  gender TEXT,
  dob TEXT,                            -- 出生日期 'YYYY-MM-DD'
  district TEXT,                       -- 户籍区（NULL=household 户籍信息未覆盖，合并必有漏项）
  street TEXT,                         -- 户籍街道（NULL 同上）
  address TEXT,                        -- 户籍详址（NULL 同上）
  tags TEXT,                           -- 标签，如 '前科人员,重点关注'（空=未进人员库 focus_person）
  sources TEXT                         -- 记录级血缘：本实体合并自哪些物理表（逗号分隔）
);
CREATE TABLE case_view (               -- 案件视图（警综）
  case_no TEXT PRIMARY KEY,            -- 案件编号，如 'A110105-0917'
  title TEXT,
  type TEXT,                           -- 案件类型：盗窃/诈骗/伤害/纠纷/扰序
  level TEXT,                          -- 一般/较大/重大
  status TEXT,                         -- 侦办中/已破案/已移送
  occurred_at TEXT,                    -- 案发时间
  district TEXT,
  street TEXT,
  location TEXT,
  sources TEXT                         -- 记录级血缘：case_info+case_progress（新立案进度未回填则仅 case_info）
);
CREATE TABLE case_person_rel (         -- 案件-人员关系（角色）
  case_no TEXT,
  entity_id TEXT,
  role TEXT,                           -- 嫌疑人/报案人/受害人/证人/同案人
  sources TEXT                         -- 记录级血缘：本条关系来自哪张物理表
);
CREATE TABLE vehicle_view (            -- 车辆视图
  plate TEXT PRIMARY KEY,              -- 车牌，如 '京N8F2Q6'
  owner_entity_id TEXT,                -- 车主统一实体ID
  model TEXT,
  color TEXT,
  sources TEXT                         -- 记录级血缘：vehicle_info（机动车登记单源）
);
CREATE TABLE vehicle_pass (            -- 过车记录（卡口）
  plate TEXT,
  checkpoint TEXT,                     -- 卡口点位（checkpoint_info 基础表丰富名称）
  pass_time TEXT,                      -- 过车时间
  sources TEXT                         -- 记录级血缘：vehicle_pass_record+checkpoint_info
);`;

/* ═════════ 确定性随机（mulberry32） ═════════ */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rnd = mulberry32(20261224);
const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
const ri = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
const wpick = <T,>(arr: [T, number][]): T => {
  const tw = arr.reduce((a, x) => a + x[1], 0); // 权重和归一（支持任意权重刻度）
  let r = rnd() * tw;
  for (const [v, w] of arr) { if ((r -= w) <= 0) return v; }
  return arr[arr.length - 1][0];
};
/** [值, 附属, 权重] 三元组 → wpick 兼容的 [值对, 权重] */
const wtrip = <T, U,>(arr: [T, U, number][]) => arr.map(([a, b, w]) => [[a, b], w] as [[T, U], number]);

/* ═════════ 维度表（地名均为公开行政区划，人员/事件全虚构） ═════════ */
const DISTRICTS: [string, number][] = [
  ['海淀区', 1.7], ['朝阳区', 1.7], ['丰台区', 1.25], ['通州区', 1.1], ['昌平区', 1.1], ['大兴区', 1.1],
  ['西城区', 0.95], ['东城区', 0.85], ['石景山区', 0.8], ['顺义区', 0.8], ['房山区', 0.75], ['门头沟区', 0.5],
  ['怀柔区', 0.45], ['平谷区', 0.45], ['密云区', 0.45], ['延庆区', 0.4],
];
const STREETS: Record<string, string[]> = {
  海淀区: ['中关村街道', '学院路街道', '北下关街道', '万寿路街道', '海淀街道', '清河街道'],
  朝阳区: ['望京街道', '建外街道', '朝外街道', '三里屯街道', '酒仙桥街道', '亚运村街道'],
  丰台区: ['丰台街道', '卢沟桥街道', '方庄地区', '大红门街道', '看丹街道'],
  通州区: ['通运街道', '中仓街道', '北苑街道', '玉桥街道'],
  昌平区: ['城北街道', '城南街道', '回龙观街道', '天通苑北街道'],
  大兴区: ['兴丰街道', '清源街道', '观音寺街道', '西红门地区'],
  西城区: ['金融街街道', '德胜街道', '月坛街道', '白纸坊街道'],
  东城区: ['东华门街道', '交道口街道', '建国门街道', '东四街道'],
  石景山区: ['八角街道', '苹果园街道', '老山街道', '鲁谷街道'],
  顺义区: ['胜利街道', '光明街道', '旺泉街道', '双丰街道'],
  房山区: ['拱辰街道', '西潞街道', '长阳镇', '向阳街道'],
  门头沟区: ['大峪街道', '城子街道', '东辛房街道'],
  怀柔区: ['泉河街道', '龙山街道', '怀柔镇'],
  平谷区: ['滨河街道', '兴谷街道', '渔阳地区'],
  密云区: ['鼓楼街道', '果园街道', '密云镇'],
  延庆区: ['儒林街道', '香水园街道', '百泉街道'],
};
const ROADS = ['中关村大街', '成府路', '信息路', '学院路', '北四环西路', '知春路', '望京街', '阜通东大街',
  '慧忠路', '大屯路', '广渠路', '京津公路', '北苑路', '回龙观西大街', '立汤路', '欣宁街',
  '鲁谷路', '八角东街', '德胜门外大街', '广安门内大街', '丰管路', '看丹路', '万寿路', '复兴路', '清河中街'];
const MALLS = ['龙湖长楹天街', '华联购物中心', '万达广场', '合生汇', '大悦城', '凯德MALL', '印象城'];
const METROS = ['中关村站', '知春路站', '望京西站', '回龙观站', '北苑站', '通州北苑站', '西二旗站', '五道口站'];

const ALARM_TYPES: [string, string[], number][] = [
  ['纠纷', ['邻里纠纷', '家庭纠纷', '经济纠纷', '物业纠纷'], 0.24],
  ['盗窃', ['入室盗窃', '电动自行车盗窃', '扒窃', '车内财物盗窃'], 0.20],
  ['扰序', ['噪音扰民', '占道经营', '聚集扰序'], 0.13],
  ['诈骗', ['电信网络诈骗', '接触性诈骗'], 0.12],
  ['交通', ['交通事故', '剐蹭事故'], 0.11],
  ['求助', ['走失求助', '救助类'], 0.10],
  ['伤害', ['故意伤害'], 0.10],
];
const LEVELS: [string, number][] = [['一般', 0.86], ['较大', 0.12], ['重大', 0.02]];
const STATUSES: [string, number][] = [['已办结', 0.62], ['办理中', 0.28], ['已归档', 0.10]];
const SURNAMES = ['张', '王', '李', '赵', '刘', '陈', '杨', '黄', '周', '吴', '徐', '孙', '马', '朱', '胡', '郭', '何', '高', '林', '郑'];
const GIVEN = ['伟', '芳', '娜', '敏', '静', '磊', '军', '洋', '勇', '艳', '杰', '涛', '明', '超', '霞', '平', '刚', '文', '楠', '婷'];
const CHECKPOINTS = ['京藏高速清河收费站', '中关村大街北口卡口', 'G6辅路监控点', '望京桥东卡口', '回龙观东大街卡口',
  '北四环中关村桥卡口', '成府路东口卡口', '学院路学知口卡口', '万泉河桥卡口', '西三旗桥卡口', '上地信息路卡口', '清河中街西口卡口'];

/* ═════════ 工具 ═════════ */
const pad = (n: number) => String(n).padStart(2, '0');
const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
/** daysAgo 前的某一天内的随机时刻（白天密、凌晨疏） */
function at(daysAgo: number): string {
  const day = new Date(Date.now() - daysAgo * 86400e3);
  const h = Math.min(23, Math.floor(Math.pow(rnd(), 0.62) * 24));
  const d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, ri(0, 59), ri(0, 59));
  return fmt(d);
}
function makeLocation(district: string, street: string): string {
  const r = rnd();
  if (r < 0.45) return `${district}${street}·${pick(ROADS)}${ri(1, 299)}号`;
  if (r < 0.75) return `${district}${street}·${pick(ROADS)}${ri(1, 30)}号院${ri(1, 25)}号楼`;
  if (r < 0.9) return `${district}${street}·地铁${pick(METROS)}`;
  return `${district}${street}·${pick(MALLS)}`;
}
const personName = () => pick(SURNAMES) + pick(GIVEN);

/* ═════════ 建库（幂等：库存在则跳过） ═════════ */
export function ensureDb(): void {
  if (existsSync(DB_PATH)) return;
  rnd = mulberry32(20261224);
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.exec(DDL_TEXT);

  /* ── person_view：79 名随机人员 + 张三（ENT_P_001204，对齐 DFE 实体卡） + 李四（ENT_P_001187 同案人） ──
   * 记录级血缘 sources + 合并漏项：约 38% 实体 household 户籍未覆盖（区/街道/详址 NULL）、
   * 35% 缺 population_flow、无标签=未进人员库 focus_person——翻表可见 NULL 是数据融合的真实样貌 */
  const insP = db.prepare('INSERT INTO person_view VALUES (?,?,?,?,?,?,?,?,?,?)');
  const persons: { eid: string; name: string }[] = [];
  for (let i = 1; i <= 79; i++) {
    const eid = `ENT_P_0010${pad(i)}`;
    const name = personName();
    persons.push({ eid, name });
    const y = ri(1960, 2004), m = ri(1, 12), dd = ri(1, 28);
    const hasHousehold = rnd() < 0.62;
    const district = wpick(DISTRICTS);
    const street = pick(STREETS[district]);
    const tags = rnd() < 0.16 ? pick([['前科人员'], ['重点关注'], ['涉赌'], ['涉毒前科']]).join(',') : '';
    const srcs = ['person_info'];
    if (hasHousehold) srcs.push('household');
    if (rnd() < 0.35) srcs.push('population_flow');
    if (tags) srcs.push('focus_person');
    insP.run(eid, name, `11010${ri(1, 8)}${y}${pad(m)}${pad(dd)}${ri(100, 999)}${pick(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'X'])}`,
      rnd() < 0.52 ? '男' : '女', `${y}-${pad(m)}-${pad(dd)}`,
      hasHousehold ? district : null, hasHousehold ? street : null,
      hasHousehold ? `${district}${street}·${pick(ROADS)}${ri(1, 99)}号院${ri(1, 18)}号楼` : null,
      tags, srcs.join(','));
  }
  insP.run('ENT_P_001204', '张三', '110108199203154821', '男', '1992-03-15', '海淀区', '中关村街道',
    '海淀区中关村街道·中关村南二街12号院3号楼', '前科人员,重点关注', 'person_info,household,population_flow,focus_person');
  persons.push({ eid: 'ENT_P_001204', name: '张三' });
  insP.run('ENT_P_001187', '李四', '110105198811073612', '男', '1988-11-07', '朝阳区', '酒仙桥街道',
    '朝阳区酒仙桥街道·驼房营路26号院2号楼', '前科人员', 'person_info,household,focus_person');
  persons.push({ eid: 'ENT_P_001187', name: '李四' });

  /* ── case_view + case_person_rel ── */
  const insC = db.prepare('INSERT INTO case_view VALUES (?,?,?,?,?,?,?,?,?,?)');
  const insR = db.prepare('INSERT INTO case_person_rel VALUES (?,?,?,?)');
  const relRows: [string, string, string][] = [];
  const CASE_TYPES: [string, string[], number][] = [
    ['盗窃', ['入室盗窃', '电动自行车盗窃', '扒窃'], 0.3], ['诈骗', ['电信网络诈骗', '接触性诈骗'], 0.22],
    ['伤害', ['故意伤害'], 0.16], ['纠纷', ['邻里纠纷引发'], 0.16], ['扰序', ['寻衅滋事'], 0.16],
  ];
  // 叙事锚：朝阳入室盗窃案（demo1 / DFE 关系边口径），张三=嫌疑人、李四=同案人
  insC.run('A110105-0917', '朝阳区某小区入室盗窃案', '盗窃', '一般', '侦办中', at(96).slice(0, 10) + ' 02:30:00',
    '朝阳区', '望京街道', '朝阳区望京街道·阜通东大街68号院3号楼', 'case_info,case_progress');
  relRows.push(['A110105-0917', 'ENT_P_001204', '嫌疑人', 'case_person_rel'], ['A110105-0917', 'ENT_P_001187', '同案人', 'case_person_rel'],
    ['A110105-0917', 'ENT_P_001033', '报案人', 'case_person_rel'], ['A110105-0917', 'ENT_P_001042', '受害人', 'case_person_rel']);
  const roles = ['嫌疑人', '报案人', '受害人', '证人'];
  for (let i = 1; i <= 48; i++) {
    const district = wpick(DISTRICTS);
    const street = pick(STREETS[district]);
    const [type, subs] = wpick(wtrip(CASE_TYPES));
    const caseNo = `A1101${pad(ri(1, 8))}-${pad(ri(10, 28))}${pad(i)}`;
    insC.run(caseNo, `${district.replace('区', '')}某${pick(['小区', '商圈', '路段', '写字楼'])}${pick(subs)}案`,
      type, wpick(LEVELS), wpick([['侦办中', 0.4], ['已破案', 0.4], ['已移送', 0.2]]),
      at(ri(3, 88)), district, street, makeLocation(district, street),
      rnd() < 0.82 ? 'case_info,case_progress' : 'case_info');
    const n = ri(1, 3);
    for (let k = 0; k < n; k++) relRows.push([caseNo, pick(persons.filter((x) => x.eid !== 'ENT_P_001204')).eid, roles[k % roles.length], 'case_person_rel']);
  }
  db.transaction(() => relRows.forEach((r) => insR.run(...r)))();

  /* ── vehicle_view：张三的车 + 41 辆随机 ── */
  const insV = db.prepare('INSERT INTO vehicle_view VALUES (?,?,?,?,?)');
  const PLATE_L = ['A', 'B', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N', 'P', 'Q', 'Y'];
  const plate = () => `京${pick(PLATE_L)}${pick('0123456789')}${pick(PLATE_L)}${pick('0123456789')}${pick('ABCDEFGHJKLMN')}${pick('0123456789')}`;
  insV.run('京N8F2Q6', 'ENT_P_001204', '白色大众帕萨特', '白', 'vehicle_info');
  const plates = ['京N8F2Q6'];
  for (let i = 0; i < 41; i++) {
    let p = plate();
    while (plates.includes(p)) p = plate();
    plates.push(p);
    insV.run(p, pick(persons).eid, pick(['黑色奥迪A6L', '白色丰田卡罗拉', '银色本田雅阁', '蓝色比亚迪秦', '灰色五菱宏光', '红色马自达3', '黑色别克GL8']), pick(['黑', '白', '银', '灰', '蓝', '红']), 'vehicle_info');
  }

  /* ── vehicle_pass：600 条（含张三的车 8 条轨迹） ── */
  const insVp = db.prepare('INSERT INTO vehicle_pass VALUES (?,?,?,?)');
  const vpRows: [string, string, string][] = [];
  for (let i = 0; i < 8; i++) vpRows.push(['京N8F2Q6', CHECKPOINTS[i % CHECKPOINTS.length], at(ri(0, 21)), 'vehicle_pass_record,checkpoint_info']);
  for (let i = 0; i < 592; i++) {
    const local = rnd() < 0.8;
    const p = local ? pick(plates) : `${pick(['冀', '津', '鲁', '豫'])}${pick(PLATE_L)}${ri(10000, 99999)}`;
    vpRows.push([p, pick(CHECKPOINTS), at(ri(0, 29)), 'vehicle_pass_record,checkpoint_info']);
  }
  db.transaction(() => vpRows.forEach((r) => insVp.run(...r)))();

  /* ── alarm_view：背景 1120 条（排除"海淀×纠纷"组合，该桶由精确块供给）+ 精确块 ── */
  const insA = db.prepare('INSERT INTO alarm_view VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
  const aRows: (string | number | null)[][] = [];
  const pushAlarm = (district: string, daysAgo: number, type: string, subtype: string, loc?: string) => {
    const street = loc ? loc.split('·')[0].replace(district, '') : pick(STREETS[district]);
    const rep = rnd() < 0.55 ? null : pick(persons);
    aRows.push([null, at(daysAgo), district, street, loc ?? makeLocation(district, street), type, subtype,
      wpick(LEVELS), wpick(STATUSES), rep ? rep.name : personName(), rep ? rep.eid : null,
      rnd() < 0.85 ? 'police_event,dispatch_record,alert_call_log' : 'police_event,dispatch_record']);
  };
  for (let i = 0; i < 1120; i++) {
    const district = wpick(DISTRICTS);
    let t = wpick(wtrip(ALARM_TYPES));
    while (district === '海淀区' && t[0] === '纠纷') t = wpick(wtrip(ALARM_TYPES)); // 该桶数量由精确块控制
    pushAlarm(district, Math.floor(Math.pow(rnd(), 0.8) * 90), t[0], pick(t[1]));
  }
  // 海淀×纠纷 精确块：近30天 = 44 随机 + 8号院重复报警×3（其中 3 条张三报案）= 47，31-90天 = 28
  for (let i = 0; i < 44; i++) pushAlarm('海淀区', ri(0, 29), '纠纷', pick(ALARM_TYPES[0][1]));
  for (const d of [3, 11, 19]) pushAlarm('海淀区', d, '纠纷', '物业纠纷', '海淀区中关村街道·中关村南二街8号院');
  for (let k = 0; k < 3; k++) { const row = aRows[aRows.length - 1 - k]; row[9] = '张三'; row[10] = 'ENT_P_001204'; }
  // 32 天起留足 24h 余量，避免 at() 随机时刻渗入"近30天"窗口
  for (let i = 0; i < 28; i++) pushAlarm('海淀区', ri(32, 89), '纠纷', pick(ALARM_TYPES[0][1]));
  db.transaction(() => aRows.forEach((r) => insA.run(...r)))();

  db.close();
}

/** 删库重建（重置时间窗，保证"近30天=47"等口径回到剧本数字；调用前先关闭只读连接） */
export function reseed(): void {
  rmSync(DB_PATH, { force: true });
  ensureDb();
}

/* 支持 node server/seedDb.ts 手动建库（Node ≥22 原生 strip-types） */
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('seedDb.ts')) {
  ensureDb();
  console.log(`[seedDb] 语义层数据库已生成：${DB_PATH}`);
}
