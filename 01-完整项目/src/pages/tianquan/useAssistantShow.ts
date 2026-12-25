import { useCallback, useRef, useState } from 'react';
import type { CardSpec, ScriptMsg, TaskRecord, TaskScript } from '../../types';
import { buildScript, confirmFollowUps, getScriptForTask } from '../../scripts/demoScripts';
import { TASKS_BASE } from '../../data/misc';
import { loadFolders, folderSummary } from '../multimodal/caseFolders';
import { useAbsTimeline } from './useAbsTimeline';
import type { OrbSignal } from './orb';

/* ── Agent 视觉元数据（标签与 demoScripts.AGENT_LABEL 对齐，用于入群消息反解） ── */
export const AGENT_META: Record<string, { label: string; color: string; ava: string }> = {
  master: { label: '天权 · 主控', color: 'var(--brand)', ava: '权' },
  'case-material': { label: '案件材料 Agent', color: '#B8935C', ava: '材' },
  video: { label: '视频分析 Agent', color: '#5B87D8', ava: '视' },
  data: { label: '数据研判 Agent', color: '#1D5FD6', ava: '数' },
  law: { label: '法规知识 Agent', color: '#C98A5C', ava: '法' },
  report: { label: '报告生成 Agent', color: '#8A6D3B', ava: '报' },
  multimodal: { label: '多模态 Agent', color: '#5B3FA8', ava: '多' },
  'case-link': { label: '案件关联 Agent', color: '#3E6B8F', ava: '关' },
  dfe: { label: '数据融合 Agent', color: '#20507A', ava: '融' },
  zcode: { label: 'Zcode 研发 Agent', color: '#20507A', ava: 'Z' },
};
const LABEL2ID: Record<string, string> = {};
Object.keys(AGENT_META).forEach((k) => { if (k !== 'master') LABEL2ID[AGENT_META[k].label] = k; });
/** 入群消息反解 agentId：精确 label → 前缀匹配（容忍 label 表与剧本文案的细微出入） */
function joinId(text: string): string {
  const name = text.replace(' 已加入群聊', '');
  if (LABEL2ID[name]) return LABEL2ID[name];
  const hit = Object.keys(LABEL2ID).find((l) => l.startsWith(name) || name.startsWith(l));
  return hit ? LABEL2ID[hit] : `x-${name}`;
}

/* ── 材料前置门控：这些智能体开工前需要用户先提供材料（＋上传 / 演示材料） ── */
const MATERIAL_AGENTS = new Set(['case-material', 'video', 'multimodal']);
const MATERIAL_NAMES: Record<string, string> = {
  'case-material': '案件相关材料（笔录/文书）',
  video: '监控视频',
  multimodal: '多模态材料（照片/录音）',
};
export function agentMeta(id?: string) {
  if (id && AGENT_META[id]) return AGENT_META[id];
  return { label: id ?? '智能体', color: 'var(--sub)', ava: (id ?? 'A').charAt(0).toUpperCase() };
}

export interface ShowMsg {
  key: string;
  from: 'user' | 'agent' | 'system';
  agentId?: string;
  text?: string;
  cards?: CardSpec[];
  systemIcon?: ScriptMsg['systemIcon'];
  /** 用户消息来源徽标：🎤 语音 / 图 图片 / 影 视频 / 音 音频 / 键 键入 */
  badge?: string;
  /** 材料请求消息：附「使用演示材料」按钮 */
  materialAsk?: string[];
  /** 卷宗消息（＋号「发送卷宗」）：渲染为文件夹卡片 */
  dossier?: { name: string; caseNo: string; summary: string };
  waitForConfirm?: boolean;
  confirmState?: 'idle' | 'ok' | 'no';
}

export interface CallRow { t: string; cat: 'skill' | 'tool' | 'agent' | 'hand'; name: string; info: string }
export interface LogLine { t: string; txt: string }
export interface PanelCard {
  key: string; pid: string; label: string; color: string;
  born: number; logs: LogLine[]; calls: CallRow[];
  count: string; doing: string; dead: boolean; deadSum?: string;
}

export interface TaskMeta { name: string; idStr: string; req: string }

const short = (s: string, n = 20) => (s.length > n ? `${s.slice(0, n)}…` : s);

export function useAssistantShow() {
  const tl = useAbsTimeline();
  const sigRef = useRef<OrbSignal>({ listening: false, speaking: false, theater: false, speakT0: 0 });
  const keySeq = useRef(0);
  const pidSeq = useRef(0);
  const produceRef = useRef(0);
  const curTask = useRef<TaskRecord | null>(null);
  const curScript = useRef<TaskScript | null>(null);
  const runningRef = useRef(false);
  const spawnedRef = useRef<Set<string>>(new Set());
  const pendingRef = useRef<ScriptMsg[]>([]);       // 材料门控后被暂停的消息
  const needMaterialRef = useRef(false);
  /* 材料已随指令先行提供（发卷宗/上传文件即开演、深链 auto）：
   * 剧本材料门控触发时不再等用户操作，自动"接入先行材料"放行 */
  const autoMaterialRef = useRef(false);
  const [needMaterial, setNeedMaterial] = useState(false);
  const [script, setScript] = useState<TaskScript | null>(null);
  const speedRef = useRef(1);
  const [speed, setSpeedState] = useState(1);

  const [msgs, setMsgs] = useState<ShowMsg[]>([]);
  const [panels, setPanels] = useState<PanelCard[]>([]);
  const [chip, setChip] = useState('待命');
  const [theater, setTheater] = useState(false);
  const [subtitle, setSubtitle] = useState({ text: '', show: false });
  const [subHead, setSubHead] = useState({ text: '', show: false });
  const [disp, setDisp] = useState(false);
  const [produce, setProduce] = useState(0);
  const [taskMeta, setTaskMeta] = useState<TaskMeta>({ name: '警情综合研判', idStr: 'BJGA-T-DEMO1', req: '' });

  const nextKey = () => `k${++keySeq.current}`;
  const pushMsg = (m: Omit<ShowMsg, 'key'>) => setMsgs((v) => [...v, { ...m, key: nextKey() }]);
  const addProduce = (n: number) => { produceRef.current += n; setProduce(produceRef.current); };

  /* ── 面板操作 ── */
  const spawnPanel = useCallback((key: string, label: string, color: string) => {
    pidSeq.current += 1;
    const pid = `PID-${String(pidSeq.current).padStart(2, '0')}`;
    setPanels((v) => [...v, {
      key, pid, label, color, born: performance.now(),
      logs: [], calls: [], count: '', doing: '装载任务上下文…', dead: false,
    }]);
  }, []);
  const panelOp = (key: string, op: (p: PanelCard) => Partial<PanelCard> | null) => {
    setPanels((v) => v.map((p) => (p.key === key && !p.dead ? { ...p, ...(op(p) ?? {}) } : p)));
  };
  const panelLog = (key: string, txt: string) =>
    panelOp(key, (p) => ({ logs: [...p.logs, { t: ((performance.now() - p.born) / 1000).toFixed(1), txt }].slice(-6) }));
  const panelDoing = (key: string, doing: string) => panelOp(key, () => ({ doing }));
  const panelCount = (key: string, count: string) => panelOp(key, () => ({ count }));
  const panelCall = (key: string, cat: CallRow['cat'], name: string, info: string) =>
    panelOp(key, (p) => ({ calls: [...p.calls, { t: ((performance.now() - p.born) / 1000).toFixed(1), cat, name, info }] }));
  const panelDie = (key: string, sum: string) => {
    setPanels((v) => v.map((p) => (p.key === key ? { ...p, dead: true, deadSum: sum, doing: '', count: p.count } : p)));
  };
  const killAll = (gap = 260) => {
    setPanels((v) => {
      v.forEach((p, i) => {
        if (!p.dead) tl.at(tl.now() + 140 + i * gap, () => panelDie(p.key, `<b>✓ ${p.label}</b> · 产出已移交总控`));
      });
      return v;
    });
  };

  /* ── 剧场序幕：收音 → 识别字幕 → 派发 → 回场（时长随倍速压缩） ── */
  const playPrelude = (desc: string): number => {
    const sp = speedRef.current;
    const tWake = 600 / sp;
    tl.at(tWake, () => {
      setTheater(true); sigRef.current.theater = true; sigRef.current.listening = true;
      setSubtitle({ text: '', show: false });
      setSubHead({ text: '● LISTENING · 正在收音', show: true });
    });
    const tListen = tWake + 3200 / sp;
    tl.at(tListen, () => {
      sigRef.current.listening = false;
      setSubHead({ text: '● 识别完成', show: true });
      setSubtitle({ text: '', show: true });
    });
    const step = Math.max(30, (4200 / sp) / Math.max(1, desc.length));
    for (let i = 1; i <= desc.length; i++) {
      tl.at(tListen + i * step, () => setSubtitle({ text: desc.slice(0, i), show: true }));
    }
    const tSubEnd = tListen + desc.length * step;
    tl.at(tSubEnd + 650 / sp, () => {
      setDisp(true);
      tl.at(tl.now() + 1550 / sp, () => setDisp(false));
    });
    const tRecede = tSubEnd + (650 + 1500) / sp;
    tl.at(tRecede, () => {
      setTheater(false); sigRef.current.theater = false;
      setSubtitle({ text: '', show: false });
      setSubHead({ text: '', show: false });
      setChip('运行中');
    });
    return tRecede;
  };

  /* ── 单条 ScriptMsg 落地：左对话 + 右面板联动 ── */
  const applyMsg = (m: ScriptMsg, t: number) => {
    if (m.from === 'system') {
      pushMsg({ from: 'system', text: m.text, systemIcon: m.systemIcon });
      if (m.systemIcon === 'join') {
        const id = joinId(m.text ?? '');
        if (!spawnedRef.current.has(id)) {
          spawnedRef.current.add(id);
          const meta = agentMeta(id);
          spawnPanel(id, meta.label.replace(' Agent', ''), meta.color);
          panelCall(id, 'agent', '天权编排 → 加入', '临时组队');
        }
      }
      return;
    }
    if (m.from === 'user') {
      pushMsg({ from: 'user', text: m.text });
      return;
    }
    const meta = agentMeta(m.agentId);
    pushMsg({ from: 'agent', agentId: m.agentId, text: m.text, cards: m.cards, waitForConfirm: m.waitForConfirm });

    if (m.agentId === 'master') {
      // 主控：final 卡 → 收尾所有存活进程；confirm → 待确认
      if (m.cards?.some((c) => c.kind === 'final')) {
        killAll(220);
        addProduce(6);
        tl.at(t + 300, () => setChip('待确认'));
      }
      if (m.waitForConfirm) tl.at(t + 100, () => setChip('待确认'));
      return;
    }

    // 子 agent：面板联动（无入群 sysmsg 的——如报告段——首次发言时补 spawn）
    const id = m.agentId ?? 'x';
    if (!spawnedRef.current.has(id)) {
      spawnedRef.current.add(id);
      const meta2 = agentMeta(id);
      spawnPanel(id, meta2.label.replace(' Agent', ''), meta2.color);
      panelCall(id, 'agent', '天权编排 → 加入', '结果汇总阶段加入');
    }
    const done = m.nodeStatus?.[`n-${m.agentId ?? ''}`] === 'done';
    panelDoing(id, m.phase ?? '执行中…');
    if (m.text) panelLog(id, `▸ ${short(m.text.replace(/\s+/g, ' '), 24)}`);
    if (m.cards?.length) {
      let statSum = 0;
      m.cards.forEach((c) => {
        if (c.kind === 'skill') {
          panelCall(id, 'skill', c.title.replace(' Skill', ''), c.skillId ?? '已完成');
          statSum += c.resultStats?.reduce((a, s) => a + (parseInt(s.value, 10) || 0), 0) ?? 0;
        } else if (c.kind === 'dataQuery') {
          panelCall(id, 'tool', c.title.replace(' Skill', ''), c.resultNote ?? `${c.databases.length} 库联查`);
          statSum += 4;
        } else if (c.kind === 'reportGen' || c.kind === 'chart') {
          panelCall(id, 'skill', c.title, '已完成');
          statSum += c.kind === 'reportGen' ? c.sections.length : c.data.length;
        } else if (c.kind === 'code' || c.kind === 'agentDef') {
          panelCall(id, 'tool', c.kind === 'code' ? c.filename : 'agent.yaml', '生成 ✓');
          statSum += 3;
        } else {
          panelCall(id, 'skill', 'title' in c ? c.title : c.kind, '已完成');
          statSum += 4;
        }
      });
      addProduce(statSum || 3);
      panelCount(id, `✓ ${statSum || m.cards.length} 项`);
    }
    if (done) {
      tl.at(t + 1200, () => {
        panelCall(id, 'hand', '→ 总控汇总', '产出移交');
        panelDie(id, `<b>✓ ${meta.label.replace(' Agent', '')}</b> · ${m.taskStats ? `子任务完成` : '产出已移交'}`);
      });
    }
  };

  /* ── 载入任务到待命：清空舞台、更新任务头，等待点击光球收音 ── */
  const arm = useCallback((task: TaskRecord, script?: TaskScript) => {
    curTask.current = task;
    curScript.current = script ?? getScriptForTask(task);
    setScript(curScript.current);
    runningRef.current = false;
    tl.clear(); tl.reset();
    pidSeq.current = 0; produceRef.current = 0; setProduce(0);
    spawnedRef.current = new Set();
    pendingRef.current = [];
    needMaterialRef.current = false; setNeedMaterial(false);
    setMsgs([]); setPanels([]);
    setChip('待命'); setDisp(false);
    setSubtitle({ text: '', show: false }); setSubHead({ text: '', show: false });
    setTheater(false);
    sigRef.current.theater = false; sigRef.current.listening = false;
    autoMaterialRef.current = false;
    setTaskMeta({ name: task.title, idStr: `BJGA-T-${task.id.replace('task-', '').toUpperCase()}`, req: task.desc || task.title });
  }, [tl]);

  /* ── 执行当前任务：voice=点球收音全流程（剧场态）；direct=直接回放对话（键入）。
     force=true 允许打断进行中的任务（重放按钮用）；点光球走默认防重入 ── */
  const run = useCallback((mode: 'voice' | 'direct', force = false, opts?: { dossier?: ShowMsg['dossier']; autoMaterial?: boolean }) => {
    const task = curTask.current;
    const sc = curScript.current;
    if (!task || !sc) return;
    if (runningRef.current && !force) return;
    /* 材料随指令先行提供：门控自动放行（发卷宗/上传即开演、深链 auto=1） */
    autoMaterialRef.current = !!(opts?.autoMaterial || opts?.dossier);
    runningRef.current = true;
    tl.clear(); tl.reset();
    pidSeq.current = 0; produceRef.current = 0; setProduce(0);
    spawnedRef.current = new Set();
    pendingRef.current = [];
    needMaterialRef.current = false; setNeedMaterial(false);
    setMsgs([]); setPanels([]); setChip('待命'); setDisp(false);
    setSubtitle({ text: '', show: false }); setSubHead({ text: '', show: false });
    setTheater(false);
    sigRef.current.theater = false; sigRef.current.listening = false;

    const desc = task.desc || sc.userPrompt;
    const sp = speedRef.current;
    let tBase: number;
    if (mode === 'voice') {
      tBase = playPrelude(desc); // 收音 → 字幕 → 派发 → 回场
      tl.at(tBase + 700 / sp, () => pushMsg({ from: 'user', text: desc, badge: '🎤' }));
      tBase += 1400 / sp;
    } else {
      tBase = 600 / sp;
      tl.at(tBase, () => pushMsg({ from: 'user', text: opts?.dossier ? `发送卷宗「${opts.dossier.name}」，请组织多模态联合分析` : desc, badge: opts?.dossier ? '卷' : '键', ...(opts?.dossier ? { dossier: opts.dossier } : {}) }));
    }
    let t = tBase;
    // 跳过脚本自带的 user 首条（序幕/键入已派发）
    const list = sc.msgs[0]?.from === 'user' ? sc.msgs.slice(1) : sc.msgs;
    const stepOf = (d: number) => Math.max(120, d / sp);

    /* 材料前置门控：第一个材料类智能体的开工消息前暂停，等用户上传/使用演示材料 */
    const gateIdx = list.findIndex((m) => m.from === 'agent' && MATERIAL_AGENTS.has(m.agentId ?? ''));
    if (gateIdx > 0) {
      list.slice(0, gateIdx).forEach((m) => {
        t += stepOf(m.delay);
        tl.at(t, () => applyMsg(m, t));
      });
      pendingRef.current = list.slice(gateIdx);
      tl.at(t + 900 / sp, askMaterial);
    } else {
      list.forEach((m) => {
        t += stepOf(m.delay);
        tl.at(t, () => applyMsg(m, t));
      });
      tl.at(t + 1600 / sp, () => { runningRef.current = false; });
    }
  }, [tl]);

  /* ── 材料门控：请求材料（对话消息 + ＋号脉冲 + 状态待材料 + 材料类进程卡挂起） ── */
  const askMaterial = useCallback(() => {
    /* 材料已随指令先行提供：不请求、不暂停，直接走接入恢复流程 */
    if (autoMaterialRef.current) {
      needMaterialRef.current = true;
      tl.at(tl.now() + 700, () => resumeGate('先行提供的卷宗 / 文件'));
      return;
    }
    const kinds = [...new Set((curTask.current?.agents ?? []).filter((a) => MATERIAL_AGENTS.has(a)).map((a) => MATERIAL_NAMES[a]))];
    const names = kinds.length ? kinds.join('、') : '相关材料';
    pushMsg({
      from: 'agent', agentId: 'master',
      text: `开始分析前需要您提供${names}。请点击左下角 ＋ 上传材料，或直接使用演示材料开始。`,
      materialAsk: kinds.length ? kinds : ['相关材料'],
    });
    setChip('待材料');
    needMaterialRef.current = true;
    setNeedMaterial(true);
    setPanels((v) => v.map((p) => (MATERIAL_AGENTS.has(p.key) && !p.dead ? { ...p, doing: '等待材料接入…' } : p)));
  }, [tl]);

  /* ── 材料接入后恢复时间线（＋上传流程收尾或演示材料按钮触发） ── */
  const resumeGate = useCallback((source: string) => {
    if (!needMaterialRef.current) return;
    needMaterialRef.current = false;
    setNeedMaterial(false);
    const sp = speedRef.current;
    const rest = pendingRef.current;
    pendingRef.current = [];
    tl.at(tl.now() + 400 / sp, () => pushMsg({ from: 'agent', agentId: 'master', text: `材料已接入（${source}），相关专业智能体开始分析。` }));
    tl.at(tl.now() + 500 / sp, () => setChip('运行中'));
    let tt = tl.now() + 1100 / sp;
    rest.forEach((m) => {
      tt += Math.max(120, m.delay / sp);
      tl.at(tt, () => applyMsg(m, tt));
    });
    tl.at(tt + 1600 / sp, () => { runningRef.current = false; });
  }, [tl]);

  /* ── 人工确认（驳回可带理由：计入评测真值层并回声给主控） ── */
  const confirmChoice = useCallback((ok: boolean, reason?: string) => {
    setMsgs((v) => {
      const idx = [...v].reverse().findIndex((m) => m.waitForConfirm && !m.confirmState);
      if (idx < 0) return v;
      const i = v.length - 1 - idx;
      return v.map((m, j) => (j === i ? { ...m, confirmState: ok ? ('ok' as const) : ('no' as const) } : m));
    });
    const task = curTask.current;
    /* 人工反馈 → 评测与进化（真值层跨页联动：localStorage 桥，模式同 dfe.drift.v1） */
    try {
      const KEY = 'eval.feedback.v1';
      const arr = JSON.parse(localStorage.getItem(KEY) ?? '[]') as { task: string; title: string; act: string; reason?: string; t: number }[];
      arr.unshift({
        task: task?.id ?? 'task', title: task?.title ?? '自定义任务',
        act: ok ? 'confirm' : 'reject',
        ...(ok ? {} : { reason: reason || '' }),
        t: Date.now(),
      });
      localStorage.setItem(KEY, JSON.stringify(arr.slice(0, 20)));
    } catch { /* 演示环境静默 */ }
    if (ok) {
      setChip('已确认');
      const follow = confirmFollowUps(task?.id ?? 'task', task?.id === 'task-demo5');
      const sp = speedRef.current;
      let ft = tl.now() + 400 / sp;
      follow.forEach((m) => {
        ft += Math.max(150, m.delay / sp);
        tl.at(ft, () => applyMsg(m, ft));
      });
    } else {
      setChip('已驳回');
      tl.at(tl.now() + 400 / speedRef.current, () => pushMsg({ from: 'system', text: reason ? `已驳回 · 原因：${reason}` : '已驳回 · 等待修改意见后重新执行' }));
      tl.at(tl.now() + 1100 / speedRef.current, () =>
        pushMsg({
          from: 'agent', agentId: 'master',
          text: reason
            ? `收到驳回意见：「${reason}」。我将按此调整执行方案，重新组织智能体执行。`
            : '收到驳回意见入口。请补充说明需要调整的内容，我将重新组织智能体执行。',
        }));
    }
  }, [tl]);

  /* ── 多模态上传（＋菜单） ── */
  const upload = useCallback((kind: string) => {
    if (sigRef.current.theater) return;
    /* 待命态：上传即开演——不再等点光球，材料门控自动放行 */
    if (!runningRef.current && !needMaterialRef.current) {
      run('direct', false, { autoMaterial: true });
      return;
    }
    pushMsg({ from: 'user', text: `补充${kind}材料，一并纳入研判`, badge: kind.includes('图片') ? '图' : kind.includes('视频') ? '影' : '音' });
    pidSeq.current += 1;
    const key = `mm-${++keySeq.current}`;
    const pid = `PID-M${pidSeq.current}`;
    setPanels((v) => [...v, {
      key, pid, label: '多模态子代理', color: '#5B3FA8', born: performance.now(),
      logs: [], calls: [], count: '', doing: '接入材料…', dead: false,
    }]);
    tl.at(tl.now() + 500, () => pushMsg({ from: 'agent', agentId: 'master', text: `已接收${kind}材料（演示材料 · 模拟接入），多模态子代理已加入工作组进行要素提取，进度见右侧面板。` }));
    tl.at(tl.now() + 800, () => { panelLog(key, `▸ ${kind}接入 ✓`); panelDoing(key, '要素提取…'); panelCall(key, 'tool', 'OCR/多模态理解', kind); });
    tl.at(tl.now() + 1800, () => { panelCount(key, '✓ 3 项特征'); panelCall(key, 'hand', '→ 数据研判', '要素 ×3'); addProduce(3); });
    tl.at(tl.now() + 2500, () => panelDie(key, '<b>✓ 多模态子代理</b> · 材料要素 ×3 已并入研判'));
    /* 若正处于材料门控等待，上传完成后自动恢复时间线 */
    if (needMaterialRef.current) tl.at(tl.now() + 2950, () => resumeGate(kind));
  }, [tl, run, resumeGate]);

  /* ── 发送卷宗（多模态中心案件文件夹 → 聊天流）──
   * 卷宗卡片消息 + 多模态子代理接入要素提取；处于材料门控时同上传一样恢复时间线 */
  const sendDossier = useCallback((folderId: string) => {
    const f = loadFolders().find((x) => x.id === folderId);
    if (!f || sigRef.current.theater) return;
    const dz = { name: f.name, caseNo: f.caseNo, summary: folderSummary(f) };
    /* 待命态：发卷宗即开演——装载卷宗关联任务直接回放（卷宗卡片附在指令气泡上），
     * 材料门控自动放行；切换历史任务不再冲掉已发内容 */
    if (!runningRef.current && !needMaterialRef.current) {
      const task = TASKS_BASE.find((t) => t.id === f.linkedTaskId);
      if (task) { arm(task); run('direct', false, { dossier: dz }); return; }
    }
    pushMsg({ from: 'user', text: `发送卷宗「${f.name}」，请组织多模态联合分析`, badge: '卷',
      dossier: { name: f.name, caseNo: f.caseNo, summary: folderSummary(f) } });
    pidSeq.current += 1;
    const key = `dz-${++keySeq.current}`;
    const pid = `PID-D${pidSeq.current}`;
    setPanels((v) => [...v, {
      key, pid, label: '多模态子代理', color: '#5B3FA8', born: performance.now(),
      logs: [], calls: [], count: '', doing: '接入卷宗…', dead: false,
    }]);
    tl.at(tl.now() + 500, () => pushMsg({ from: 'agent', agentId: 'master', text: `已接收卷宗「${f.name}」（${f.files.length} 个素材 · 演示模拟接入），多模态子代理已加入工作组，按类型并行抽取要素，进度见右侧面板。` }));
    tl.at(tl.now() + 800, () => { panelLog(key, '▸ 卷宗接入 ✓ ' + folderSummary(f)); panelDoing(key, '要素提取…'); panelCall(key, 'tool', 'OCR/ASR/视频理解', '卷宗'); });
    tl.at(tl.now() + 1800, () => { panelCount(key, '✓ 5 项特征'); panelCall(key, 'hand', '→ 数据研判', '要素 ×5'); addProduce(5); });
    tl.at(tl.now() + 2500, () => panelDie(key, '<b>✓ 多模态子代理</b> · 卷宗要素 ×5 已并入研判'));
    if (needMaterialRef.current) tl.at(tl.now() + 2950, () => resumeGate('卷宗'));
  }, [tl, arm, run, resumeGate]);

  /* ── 自由输入：待命=键入即开演（剧本预设，无论输入什么都按剧本推进）；
         门控中=键入即放行（演示材料自动接入）；运行中=记录回执 ── */
  const sendText = useCallback((v: string) => {
    if (!v || sigRef.current.theater) return;
    if (!runningRef.current && !needMaterialRef.current) {
      /* 待命开演：run 内同步清空舞台后再补插用户原文（保留键入、剧本照演） */
      run('direct', false, { autoMaterial: true });
      pushMsg({ from: 'user', text: v, badge: '键' });
      return;
    }
    pushMsg({ from: 'user', text: v, badge: '键' });
    if (needMaterialRef.current) {
      tl.at(tl.now() + 500, () => resumeGate('键入推进 · 演示材料自动接入'));
      return;
    }
    tl.at(tl.now() + 700, () =>
      pushMsg({ from: 'agent', agentId: 'master', text: '已记录（演示环境）。正式版将经总控编排专业智能体执行。' }));
  }, [tl, run, resumeGate]);

  /* ── 消息内「使用演示材料」按钮：等价于上传，恢复被门控的时间线 ── */
  const useDemoMaterial = useCallback(() => {
    if (!needMaterialRef.current) return;
    pushMsg({ from: 'user', text: '使用演示材料库材料（演示）', badge: '材' });
    resumeGate('演示材料库 · 模拟接入');
  }, [resumeGate]);

  /* ── 新建任务（通用组队剧本，创建即直接执行） ── */
  const playCustom = useCallback((name: string, desc: string) => {
    const task: TaskRecord = {
      id: `task-live-${Date.now() % 100000}`,
      title: name,
      desc: desc || `完成「${name}」相关研判工作`,
      creator: '张警官', master: 'master',
      agents: ['case-material', 'data', 'report'],
      status: 'running', createdAt: '', duration: '进行中', result: '',
      progress: 0, phase: '待启动', favorite: false,
    };
    const script = buildScript({
      taskId: task.id,
      userPrompt: task.desc,
      agentIds: task.agents,
      title: name,
    });
    arm(task, script);
    run('direct');
  }, [arm, run]);

  /** ↺ 重放 = 打断并直接回放当前任务对话（不进收音剧场；看收音全流程请点光球） */
  const replay = useCallback(() => { run('direct', true); }, [run]);

  /** 倍速调节（1 / 1.5 / 2）：立即对未触发事件按剩余时间等比缩放，运行中切换即时生效 */
  const setSpeed = useCallback((v: number) => {
    const r = v / speedRef.current;
    if (r === 1) return;
    speedRef.current = v;
    setSpeedState(v);
    tl.rescale(r);
  }, [tl]);

  /** 点左下角光球 = 收音全流程（唯一触发收听的入口） */
  const micClick = useCallback(() => {
    if (!runningRef.current && !sigRef.current.theater) run('voice');
  }, [run]);

  return {
    msgs, panels, chip, theater, subtitle, subHead, disp, produce, taskMeta, needMaterial, script, speed,
    sigRef, arm, run, replay, playCustom, confirmChoice, upload, sendDossier, sendText, micClick, useDemoMaterial, setSpeed,
  };
}
