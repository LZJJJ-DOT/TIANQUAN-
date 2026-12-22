import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard, Command, AudioWaveform, Bot, Workflow, GitMerge, Layers,
  Code2, Library, FlaskConical, Cpu, Settings, Play, Activity, Bell,
} from 'lucide-react';
import type { PageKey, TaskRecord } from '../../types';
import { TASKS_BASE } from '../../data/misc';
import { TASK_STATUS_LABEL } from '../../types';
import { useApp } from '../../store/AppContext';
import DotMap from './DotMap';
import OrbCanvas from '../tianquan/OrbCanvas';
import type { OrbSignal } from '../tianquan/orb';
import { agentMeta } from '../tianquan/useAssistantShow';
import '../tianquan/tianquan.css';
import './screen.css';

/* ═══ 态势指挥大屏（工作台首页）：点阵地图 × KPI × 语音轨 × 四源流 × 任务表
 * 演示动线：首页看态势 → 点地图聚焦 → 「一键演示」/任务回放 → #/tianquan 剧场 ═══ */

const NAV: { label: string; items: { key: PageKey; name: string; icon: typeof LayoutDashboard }[] }[] = [
  { label: '总览', items: [{ key: 'dashboard', name: '态势指挥大屏', icon: LayoutDashboard }] },
  {
    label: '智能协同',
    items: [
      { key: 'command', name: '指挥中心', icon: Command },
      { key: 'tianquan', name: '天权助手', icon: AudioWaveform },
      { key: 'agents', name: '智能体广场', icon: Bot },
      { key: 'skills', name: 'Skill 中心', icon: Workflow },
    ],
  },
  {
    label: '数据与多模态',
    items: [
      { key: 'datafusion', name: '数据融合中心', icon: GitMerge },
      { key: 'multimodal', name: '多模态中心', icon: Layers },
    ],
  },
  {
    label: '研发与知识',
    items: [
      { key: 'zcode', name: 'Zcode 智能研发', icon: Code2 },
      { key: 'knowledge', name: '知识库', icon: Library },
    ],
  },
  {
    label: '运营管理',
    items: [
      { key: 'evaluation', name: '评测与进化', icon: FlaskConical },
      { key: 'models', name: '模型与工具', icon: Cpu },
      { key: 'admin', name: '系统管理', icon: Settings },
    ],
  },
];

const KPIS = [
  { kl: '今日接报警情', kv: '128', kd: '较昨日 +12%', cls: 'warn' },
  { kl: '预警事件', kv: '7', kd: '较前 15 分钟 +2', cls: 'down', vc: 'var(--danger)' },
  { kl: '在办协同任务', kv: '12', kd: '含 1 项待确认', cls: '' },
  { kl: '运行态势指数', kv: '82', kd: '环比 +3', cls: 'up', vc: 'var(--brand)' },
  { kl: '今日 Skill 调用', kv: '853', kd: '成功率 96.8%', cls: 'up' },
  { kl: '数据查询', kv: '2,846', kd: 'FDE 统一空间', cls: '' },
];

const FEED = [
  { ft: '14:04', tx: '三里屯商圈人流聚集 · 态势组已介入核查', st: '处置中', ok: false },
  { ft: '14:03', tx: '中关村电诈预警 · 反诈中心同步劝阻', st: '处置中', ok: false },
  { ft: '14:01', tx: '西站南广场密度回落至阈值内', st: '已解除', ok: true },
  { ft: '13:52', tx: '望京聚集类警情结案归档', st: '已结', ok: true },
];

const SRC_COLS = [
  {
    name: '110 接报流', live: 'LIVE · 14:0x', cls: 'run',
    rows: [
      ['海淀·中关村电信网络诈骗', '8 起'], ['海淀·五道口商圈纠纷', '5 起'], ['朝阳·三里屯商圈聚集纠纷', '12 起'],
      ['丰台·货运纠纷类警情', '6 起'], ['东城·王府井求助类', '5 起'],
    ],
  },
  {
    name: '互联网舆情', live: '公开信息', cls: 'confirm',
    rows: [
      ['本地春晚节目相关话题', '278 万'], ['春运出行攻略热搜', '94 万'], ['庙会交通管制讨论', '61 万'],
      ['反诈宣传短视频热传', '48 万'], ['城市冰雪天气关注', '41 万'],
    ],
  },
  {
    name: '视频巡检', live: '3.6 万路', cls: 'run',
    rows: [
      ['中关村大街 · 人流密度偏高', '黄色'], ['西客站北广场 · 排队滞留', '黄色'], ['五道口地铁站口 · 聚集', '橙色'],
      ['奥体中心周边 · 平稳', '正常'], ['清河枢纽 · 平稳', '正常'],
    ],
  },
  {
    name: '物联感知', live: '在线 98.2%', cls: 'done',
    rows: [
      ['海淀南部 · 噪声传感器群触发', '3 处'], ['知春路 · 井盖位移告警', '1 处'], ['全区电网负荷', '76%'],
      ['河道水位 · 平稳', '正常'], ['空气 AQI', '62 良'],
    ],
  },
] as const;

/** 各区态势 mock：按区名 hash 出稳定值（演示数据） */
function districtStat(n: string) {
  let h = 0;
  for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
  const r = (k: number, a: number, b: number) => a + (Math.floor(h / 7 ** k) % (b - a + 1));
  const types = ['电信诈骗 · 纠纷', '纠纷 · 求助', '盗窃 · 纠纷', '聚集 · 扰序'];
  return { alerts: r(1, 8, 58), tasks: r(2, 2, 6), type: types[h % types.length], idx: r(3, 62, 91) };
}

export default function ScreenPage() {
  const { page, setPage, toast } = useApp();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  const themeRef = useRef(theme);
  const sigRef = useRef<OrbSignal>({ listening: false, speaking: false, theater: false, speakT0: 0 });
  const [selected, setSelected] = useState<string | null>('海淀区');
  const [clock, setClock] = useState('');

  useEffect(() => { themeRef.current = theme; localStorage.setItem('tqa.theme', theme); }, [theme]);
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setClock(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    };
    tick();
    const iv = window.setInterval(tick, 10000);
    return () => window.clearInterval(iv);
  }, []);

  const selStat = useMemo(() => (selected ? districtStat(selected) : null), [selected]);

  /* 任务数据（AppContext 同源的 TASKS_BASE） */
  const running = TASKS_BASE.filter((t) => t.status === 'running' || t.status === 'confirm').slice(0, 2);
  const doneToday = TASKS_BASE.filter((t) => t.status === 'done').slice(0, 2);
  const recent = TASKS_BASE.slice(0, 6);

  const gotoTianquan = (task?: TaskRecord) => {
    window.location.hash = task ? `#/tianquan?task=${task.id}` : '#/tianquan';
    setPage('tianquan');
  };

  return (
    <div className="tqa-root scr-root" data-theme={theme}>
      <div className="tqa-stars" />
      <div className="tqa-veil" />

      {/* 顶栏 */}
      <div className="tqa-bar">
        <span className="tqa-tt">态势指挥大屏</span>
        <button className={`tqa-tb${theme === 't1' ? ' active' : ''}`} data-t="t1" onClick={() => setTheme('t1')}>
          <i style={{ background: '#4D6BFE' }} />曜石·蓝焰
        </button>
        <button className={`tqa-tb${theme === 't3' ? ' active' : ''}`} data-t="t3" onClick={() => setTheme('t3')}>
          <i style={{ background: '#DCE9FA' }} />晨雾·琉白
        </button>
        <span style={{ flex: 1 }} />
        <span className="tqa-tb" style={{ cursor: 'default' }}><Activity size={11} />系统正常</span>
        <span className="tqa-tb" style={{ cursor: 'default' }}><Bell size={11} />演示环境</span>
        <span className="tqa-tb" style={{ cursor: 'default' }}>张警官</span>
        <span className="tqa-tb" style={{ cursor: 'default', fontVariantNumeric: 'tabular-nums' }}>{clock}</span>
      </div>

      {/* 动态侧栏 */}
      <nav className="tqa-sbar">
        <div className="tqa-sb-logo">权</div>
        {NAV.map((g) => (
          <div key={g.label}>
            <div className="tqa-sb-g">{g.label}</div>
            {g.items.map((it) => {
              const on = page === it.key;
              return (
                <button key={it.key} className={`tqa-sb-i${on ? ' on' : ''}`} onClick={() => setPage(it.key)}>
                  <span className="ic"><it.icon size={16} strokeWidth={1.8} /></span>
                  <span className="st">{it.name}</span>
                </button>
              );
            })}
          </div>
        ))}
        <div className="tqa-sb-ft">DEMO · 演示环境<br />数据均为本地模拟</div>
      </nav>

      {/* 内容 */}
      <div className="scr-body">
        <div className="scr-pgh">
          <h1>态势指挥大屏</h1>
          <span className="sub">TIANQUAN SCREEN v2 · 北京片区点阵联动</span>
          <span className="btns">
            <button className="scr-btn" onClick={() => gotoTianquan(TASKS_BASE.find((t) => t.id === 'task-demo1'))}>
              <Play size={11} style={{ verticalAlign: -1, marginRight: 4 }} />一键演示 · 警情综合研判
            </button>
            <button className="scr-btn ghost" onClick={() => gotoTianquan(TASKS_BASE.find((t) => t.id === 'task-demo4'))}>FDE 融合演示</button>
          </span>
        </div>
        <div className="scr-pgd">早 08:00 以来全市警情平稳。点击地图区可聚焦联动（语音「天权，聚焦海淀区」等效）。</div>

        {/* KPI */}
        <div className="scr-kpis">
          {KPIS.map((k) => (
            <div className="scr-kpi" key={k.kl}>
              <div className="kl">{k.kl}</div>
              <div className="kv" style={k.vc ? { color: k.vc } : undefined}>{k.kv}</div>
              <div className={`kd${k.cls ? ` ${k.cls}` : ''}`}>{k.kd}</div>
            </div>
          ))}
        </div>

        {/* 地图 + 右列 */}
        <div className="scr-mid">
          <div className="scr-map">
            <span className="scr-tagline">北京全域 · 点阵态势 · 可点选 · 8 处警情脉冲</span>
            <DotMap selected={selected} onSelect={setSelected} theme={theme} />
            {selected && selStat && (
              <div className="scr-focus">
                <h6>
                  {selected}
                  <span className="scr-bdg run"><i />态势聚焦</span>
                </h6>
                <div className="frw"><span>今日接报警情</span><b>{selStat.alerts}</b></div>
                <div className="frw"><span>在办协同任务</span><b style={{ color: 'var(--brand)' }}>{selStat.tasks}</b></div>
                <div className="frw"><span>主要警情类型</span><b>{selStat.type}</b></div>
                <div className="frw"><span>运行态势指数</span><b style={{ color: 'var(--warm)' }}>{selStat.idx}</b></div>
                <button className="fx" onClick={() => setSelected(null)}>取消聚焦 · 回全市</button>
              </div>
            )}
          </div>

          <div className="scr-col">
            <div className="scr-panel scr-voice">
              <div className="ph">天权语音轨<span className="sp" /><span className="scr-bdg run"><i />剧场态就绪</span></div>
              <div className="pb">
                <div className="orbline">
                  <div style={{ width: 64, height: 64, cursor: 'pointer' }} title="进入天权助手语音剧场" onClick={() => gotoTianquan()}>
                    <OrbCanvas variant="mic" sigRef={sigRef} themeRef={themeRef} />
                  </div>
                </div>
                <div className="msg">
                  <div className="ma">张</div>
                  <div className="mb">🎤 天权，{selected ? `聚焦${selected}` : '播报全市态势'}</div>
                </div>
                <div className="msg">
                  <div className="ma" style={{ color: 'var(--txt)' }}>权</div>
                  <div className="mb">
                    {selected
                      ? `已聚焦${selected}。今日接报 ${selStat?.alerts} 起，${selStat?.type}为主，${selStat?.tasks} 项协同任务在办。`
                      : '全市态势平稳。今日接报 128 起，预警 7 项，12 项协同任务在办。'}
                  </div>
                </div>
                <div className="chips">
                  <span onClick={() => setSelected('朝阳区')}>聚焦朝阳</span>
                  <span onClick={() => setSelected(null)}>回全市</span>
                  <span onClick={() => toast('态势简报已推送指挥群（演示环境，仅模拟）', 'success')}>推送简报</span>
                  <span onClick={() => gotoTianquan()}>进入剧场</span>
                </div>
              </div>
            </div>
            <div className="scr-panel">
              <div className="ph">处置动态<span className="sp" /><span className="scr-bdg run"><i />LIVE</span></div>
              <div className="pb">
                {FEED.map((f) => (
                  <div className="scr-feedrow" key={f.ft}>
                    <span className="ft">{f.ft}</span>
                    <span style={{ flex: 1 }}>{f.tx}</span>
                    <span className="fb" style={{ color: f.ok ? 'var(--ok)' : 'var(--brand)' }}>{f.st}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 四源信息流 */}
        <div className="scr-panel" style={{ marginBottom: 13 }}>
          <div className="ph">
            四源信息流
            <span className="scr-bdg run"><i />{selected ? `${selected} · 已过滤` : '全市 · 未过滤'}</span>
            <span className="sp" />
          </div>
          <div className="pb scr-srccols">
            {SRC_COLS.map((c) => (
              <div className="scr-srcol" key={c.name}>
                <div className="scr-srch">
                  <span className={`scr-bdg ${c.cls}`}><i />{c.name}</span>
                  <span className="live">{c.live}</span>
                </div>
                {c.rows.map(([t, v], i) => (
                  <div className="scr-rkrow" key={i}>
                    <span className="no">{i + 1}</span>
                    <span className="rt">{t}</span>
                    <span className={`hv${v === '正常' ? ' ok' : ''}`}>{v}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* 底排：任务 */}
        <div className="scr-bot">
          <div className="scr-panel">
            <div className="ph">正在执行的任务<span className="scr-bdg run"><i />{running.length + doneToday.length} ACTIVE</span></div>
            <div className="pb">
              {[...running, ...doneToday].map((t) => {
                const dead = t.status === 'done';
                return dead ? (
                  <div className="scr-tcard dead" key={t.id}>
                    <div className="th"><span className="tn">✓ {t.title}</span><span className="ts2">{t.tag} · 已完成</span></div>
                  </div>
                ) : (
                  <div className="scr-tcard" key={t.id} style={{ cursor: 'pointer' }} onClick={() => gotoTianquan(t)}>
                    <div className="th"><span className="tn">{t.title}</span><span className="ts2">{t.phase}</span></div>
                    <div className="trow">
                      <div className="scr-bar"><i style={{ width: `${t.progress}%` }} /></div>
                      <span className="pct">{t.progress}%</span>
                      <span className={`scr-bdg ${t.status === 'confirm' ? 'confirm' : 'run'}`}><i />{TASK_STATUS_LABEL[t.status]}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="scr-panel">
            <div className="ph">最近协同任务<span className="sp" /></div>
            <div className="pb scr-tablewrap">
              <table className="scr-table">
                <thead>
                  <tr><th>任务名称</th><th>时间</th><th>发起人</th><th>参与</th><th>状态</th><th>耗时</th><th>操作</th></tr>
                </thead>
                <tbody>
                  {recent.map((t) => (
                    <tr key={t.id}>
                      <td><b>{t.title}</b>{t.demo && <span className="scr-bdg confirm" style={{ marginLeft: 7 }}><i />演示</span>}</td>
                      <td className="mono">{t.createdAt.slice(11)}</td>
                      <td>{t.creator}</td>
                      <td>
                        <span className="ava-stack">
                          {t.agents.slice(0, 3).map((a) => {
                            const m = agentMeta(a);
                            return <span key={a} className="ava-s" style={{ background: m.color === 'var(--brand)' ? '#1D5FD6' : m.color }}>{m.ava}</span>;
                          })}
                        </span>
                      </td>
                      <td>
                        <span className={`scr-bdg ${t.status === 'running' ? 'run' : t.status === 'confirm' ? 'confirm' : 'done'}`}>
                          <i />{TASK_STATUS_LABEL[t.status]}
                        </span>
                      </td>
                      <td className="mono">{t.duration}</td>
                      <td>
                        <button className="op" onClick={() => gotoTianquan(t)}>{t.demo || t.status === 'done' ? '回放' : '查看'}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
