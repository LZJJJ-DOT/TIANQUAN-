import type { MockAlert, MockCase, MockPerson, MockVehicle, MockDoc, MockVideo } from '../types';
import { mulberry32, pick, range, pad } from './rng';

const rnd = mulberry32(20260918);

const DISTRICTS = ['海淀区', '朝阳区', '西城区', '东城区', '丰台区', '石景山区', '通州区', '昌平区'];
const STREETS: Record<string, string[]> = {
  海淀区: ['中关村大街', '知春路', '学院路', '北四环西路', '西二旗大街'],
  朝阳区: ['建国路', '望京街', '朝阳北路', '三里屯路', '酒仙桥路'],
  西城区: ['金融街', '西单北大街', '广安门内大街', '德胜门外大街'],
  东城区: ['王府井大街', '东直门内大街', '崇文门外大街', '安定门外大街'],
  丰台区: ['丰台北路', '方庄路', '大红门路', '丽泽路'],
  石景山区: ['石景山路', '苹果园路', '鲁谷大街'],
  通州区: ['新华西街', '梨园路', '九棵树东路'],
  昌平区: ['回龙观西大街', '立汤路', '沙河高教园路'],
};
const ALERT_TYPES = ['邻里纠纷', '盗窃警情', '电信诈骗', '噪音扰序', '交通事故', '群众求助', '消费纠纷', '可疑人员'];
const LEVELS: MockAlert['level'][] = ['一般', '一般', '一般', '较大', '一般', '较大', '重大'];
const OFFICERS = ['张警官', '李警官', '王警官', '赵警官', '刘警官', '陈警官'];

const fmt = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

const ALERT_DESCS: Record<string, string> = {
  邻里纠纷: '报警人称楼上住户夜间噪音问题引发口角，双方情绪激动，请求民警到场调解',
  盗窃警情: '报警人称发现车内财物丢失，疑似被撬，请求民警到场核查登记',
  电信诈骗: '报警人称接到冒充客服电话，怀疑遭遇电信诈骗，已暂停转账，请求咨询处置',
  噪音扰序: '报警人称附近商铺高音揽客噪音扰民，多次沟通无效，请求处置',
  交通事故: '报警人称两车发生剐蹭，无人员受伤，双方对责任有争议，请求交警处置',
  群众求助: '报警人称老人走失，身穿深色外套，请求协助查找',
  消费纠纷: '报警人称与商家因退换货产生纠纷，协商未果，请求民警调解',
  可疑人员: '巡逻民警报告在某路段发现徘徊可疑人员，正在上前盘查',
};

/* ---------- 150 条模拟警情 ---------- */
export const MOCK_ALERTS: MockAlert[] = Array.from({ length: 150 }, (_, i) => {
  const district = pick(rnd, DISTRICTS);
  const street = pick(rnd, STREETS[district]);
  const type = pick(rnd, ALERT_TYPES);
  const daysAgo = range(rnd, 0, 29);
  const d = new Date(2026, 8, 18 - daysAgo, range(rnd, 0, 23), range(rnd, 0, 59));
  return {
    id: `JQ2026${pad(810000 + i * 37, 6)}`,
    time: fmt(d),
    district,
    location: `${district}${street}${range(rnd, 1, 200)}号附近`,
    type,
    level: pick(rnd, LEVELS),
    status: daysAgo === 0 ? pick(rnd, ['处置中', '待反馈'] as MockAlert['status'][]) : '已处置',
    officer: pick(rnd, OFFICERS),
    desc: ALERT_DESCS[type],
  };
});

/* ---------- 50 个模拟案件 ---------- */
const CASE_TYPES = ['盗窃案', '诈骗案', '故意伤害案', '寻衅滋事案', '敲诈勒索案'];
export const MOCK_CASES: MockCase[] = Array.from({ length: 50 }, (_, i) => {
  const type = pick(rnd, CASE_TYPES);
  const created = new Date(2026, 8, 18 - range(rnd, 5, 160));
  const alertIdx1 = range(rnd, 0, 149);
  const alertIdx2 = (alertIdx1 + range(rnd, 1, 20)) % 150;
  return {
    id: `A2026${pad(1020 + i * 13, 4)}`,
    name: `${pick(rnd, ['中关村', '望京', '金融街', '王府井', '方庄'])}${type === '盗窃案' ? '系列盗窃案' : type}`,
    type,
    status: pick(rnd, ['侦办中', '侦办中', '已侦结', '移交'] as MockCase['status'][]),
    createdAt: fmt(created).slice(0, 10),
    officer: pick(rnd, OFFICERS),
    alertIds: [MOCK_ALERTS[alertIdx1].id, MOCK_ALERTS[alertIdx2].id],
    summary: `经初查，该案涉及${range(rnd, 2, 6)}名当事人，已调取相关材料${range(rnd, 6, 20)}份，视频${range(rnd, 2, 8)}段，正在进一步侦办中。（演示数据）`,
  };
});

/* ---------- 20 个模拟人员（脱敏风格） ---------- */
const SURNAMES = ['张', '李', '王', '刘', '陈', '杨', '赵', '周'];
export const MOCK_PERSONS: MockPerson[] = Array.from({ length: 20 }, (_, i) => {
  const surname = pick(rnd, SURNAMES);
  return {
    id: `P2026${pad(3100 + i * 7, 4)}`,
    name: `${surname}某${pick(rnd, ['甲', '乙', '丙', '丁', 'A', 'B'])}`,
    tags: [
      pick(rnd, ['某小区业主', '沿街商户经营者', '快递从业人员', '网约车司机', '公司职员']),
      pick(rnd, ['近30天报警2次', '历史纠纷当事人', '曾配合调查', '无关人员', '重点关注（演示）']),
    ],
    note: `演示用脱敏人员档案：档案编号 P-${range(rnd, 10000, 99999)}，登记于${2024 + range(rnd, 0, 2)}年。（模拟数据，非真实人员）`,
  };
});

/* ---------- 50 辆模拟车辆（演示号段） ---------- */
const BRANDS = [
  ['大众帕萨特', '黑色'], ['丰田凯美瑞', '白色'], ['比亚迪汉', '蓝色'], ['特斯拉Model 3', '白色'],
  ['本田雅阁', '灰色'], ['奥迪A6L', '黑色'], ['五菱宏光', '银色'], ['蔚来ES6', '灰色'],
];
export const MOCK_VEHICLES: MockVehicle[] = Array.from({ length: 50 }, (_, i) => {
  const [brand, color] = pick(rnd, BRANDS);
  return {
    id: `V2026${pad(5200 + i * 11, 4)}`,
    plate: `京${pick(rnd, ['A', 'B', 'N', 'Q'])}·${range(rnd, 10000, 99999)}(演示)`,
    brand,
    color,
    owner: `${pick(rnd, SURNAMES)}某某`,
    appears: range(rnd, 1, 14),
  };
});

/* ---------- 100 份模拟材料 ---------- */
const DOC_TYPES = ['询问笔录', '情况说明', '鉴定意见', '调解协议书', '现场勘查记录', '证据清单'];
export const MOCK_DOCS: MockDoc[] = Array.from({ length: 100 }, (_, i) => {
  const k = range(rnd, 0, 49);
  const type = pick(rnd, DOC_TYPES);
  return {
    id: `D2026${pad(7100 + i * 3, 4)}`,
    title: `${MOCK_CASES[k].id} ${type}（${range(rnd, 1, 3)}）`,
    type,
    caseId: MOCK_CASES[k].id,
    pages: range(rnd, 2, 18),
    date: fmt(new Date(2026, 8, 18 - range(rnd, 3, 150))).slice(0, 10),
  };
});

/* ---------- 30 段模拟视频 ---------- */
export const MOCK_VIDEOS: MockVideo[] = Array.from({ length: 30 }, (_, i) => {
  const district = pick(rnd, DISTRICTS);
  const street = pick(rnd, STREETS[district]);
  return {
    id: `CAM2026${pad(9100 + i * 5, 4)}`,
    point: `${district}${street}路口监控`,
    district,
    duration: `00:${pad(range(rnd, 3, 28))}:00`,
    date: fmt(new Date(2026, 8, 18 - range(rnd, 0, 20), range(rnd, 8, 22))).slice(0, 16),
    size: `${range(rnd, 180, 860)} MB`,
  };
});

/* ---------- 近 30 天警情趋势（Demo 2 图表） ---------- */
export const ALERT_TREND_30D = Array.from({ length: 30 }, (_, i) => {
  const d = new Date(2026, 7, 20 + i);
  const base = 38 + Math.sin(i / 4.2) * 9 + i * 0.35;
  return {
    day: `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    警情量: Math.round(base + rnd() * 8),
    纠纷类: Math.round(base * 0.31 + rnd() * 4),
    侵财类: Math.round(base * 0.22 + rnd() * 3),
  };
});
