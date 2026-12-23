import { useEffect, useRef, useState } from 'react';
import {
  Cpu, Wrench, CircleCheck, Zap, KeyRound, PlugZap, Loader2, AlertTriangle, Settings2, Link2, RefreshCw, ChevronRight, Volume2, Gauge,
  LayoutDashboard, AudioWaveform, Bot, Workflow, GitMerge, Layers, Library, FlaskConical, Settings,
} from 'lucide-react';
import type { PageKey } from '../types';
import { MODELS } from '../data/models';
import { TOOLS } from '../data/tools';
import { SKILLS } from '../data/skills';
import { useApp } from '../store/AppContext';
import { AgentAvatar, StatusBadge, DemoBadge, Sparkline } from '../components/common';
import { testZhipu, ZHIPU_CHAT_MODELS } from '../llm/zhipuClient';
import { MicRecorder } from '../llm/speechClient';
import { QwenAsrRealtimeAdapter, QwenTtsRealtimeAdapter, qwenWsHandshake, validateSpeechConfig, friendlySpeechError, PcmAudioPlayer, type DashScopeCfg } from '../llm/qwenRealtime';
import { TIANQUAN_MODEL_GROUP } from '../data/modelRegistry';
import type { ModelRole, Tool } from '../types';
import './tianquan/tianquan.css';
import './opsShell.css';

/* ═══ 模型与工具（沉浸式壳 · theme-lab 双主题，经 opsShell 覆写旧 tailwind 色板）═══ */
const NAV: { label: string; items: { key: PageKey; name: string; icon: typeof LayoutDashboard }[] }[] = [
  { label: '总览', items: [{ key: 'dashboard', name: '态势指挥大屏', icon: LayoutDashboard }] },
  { label: '智能协同', items: [
    { key: 'tianquan', name: '天权助手', icon: AudioWaveform },
    { key: 'agents', name: '智能体广场', icon: Bot },
    { key: 'skills', name: 'Skill 中心', icon: Workflow },
  ] },
  { label: '数据与多模态', items: [
    { key: 'datafusion', name: '数据融合中心', icon: GitMerge },
    { key: 'multimodal', name: '多模态中心', icon: Layers },
    { key: 'knowledge', name: '知识库', icon: Library },
  ] },
  { label: '运营管理', items: [
    { key: 'evaluation', name: '评测与进化', icon: FlaskConical },
    { key: 'models', name: '模型与工具', icon: Cpu },
    { key: 'admin', name: '系统管理', icon: Settings },
  ] },
];

const LLM_ROLES: ModelRole[] = ['orchestrator', 'agent_default', 'multimodal'];
/** 可真实调用的角色：LLM（智谱）+ 语音五卡（千问/百炼） */
const REAL_ROLES: ModelRole[] = [...LLM_ROLES, 'speech_recognition_realtime', 'speech_synthesis_realtime', 'realtime_voice'];

/** 12 个演示案例的调用回放（mock；真实调用仍实时写入 modelLogs 并置顶） */
const MOCK_LOGS = [
  { id: 'req-7f21a0', time: '09:41', model: 'GLM-5.3', module: '海淀某警情综合分析', status: '成功', durationMs: 8420, tokens: 12840, note: '总控拆解 + 时间线生成' },
  { id: 'req-7f19c3', time: '09:36', model: 'GLM-5.4', module: '视频事件分析', status: '成功', durationMs: 15620, tokens: 18930, note: '视频抽帧 + 事件检测' },
  { id: 'req-7f188e', time: '09:32', model: 'GLM-5.4', module: '多模态材料联合分析', status: '成功', durationMs: 13870, tokens: 14020, note: '图/音/视联合研判' },
  { id: 'req-7f1742', time: '09:27', model: 'GLM-5.3', module: '开发警情统计接口', status: '成功', durationMs: 10420, tokens: 15330, note: 'vibe-coding + 单测 8/8' },
  { id: 'req-7f16b8', time: '09:22', model: 'GLM-5.3', module: '开发新的公安智能体', status: '成功', durationMs: 11240, tokens: 16420, note: 'agent.yaml 起草 + 审核' },
  { id: 'req-7f15d1', time: '09:18', model: 'GLM-5.3-Flash', module: '跨数据库信息查询', status: '成功', durationMs: 1980, tokens: 4210, note: '四库联查 SQL×8' },
  { id: 'req-7f14a6', time: '09:12', model: 'GLM-5.4', module: '某盗窃案材料梳理', status: '成功', durationMs: 9310, tokens: 11240, note: '18 份材料 OCR + 关系抽取' },
  { id: 'req-7f1392', time: '09:07', model: 'GLM-5.3-Flash', module: '某辖区重复来电研判', status: '成功', durationMs: 1210, tokens: 3640, note: '警情簇聚合' },
  { id: 'req-7f12fd', time: '09:02', model: 'GLM-5.3', module: '案件综合报告生成', status: '成功', durationMs: 7480, tokens: 10960, note: '文书渲染 + 引用校验' },
  { id: 'req-7f11c0', time: '08:56', model: 'GLM-5.3-Flash', module: '知识库智能问答', status: '成功', durationMs: 640, tokens: 2380, note: '条文对库校验' },
  { id: 'req-7f10ab', time: '08:49', model: 'GLM-5.3-Flash', module: '近30天警情趋势分析', status: '成功', durationMs: 2310, tokens: 5320, note: '趋势 + 异常波动' },
  { id: 'req-7f0f3e', time: '08:43', model: 'GLM-5.3-Flash', module: '执法规范查询', status: '成功', durationMs: 520, tokens: 1980, note: '规范条目命中' },
] as const;

export default function ModelsTools() {
  const {
    page, setPage,
    agents, customAgents, updateAgent, toast, apiConfig, setApiConfig, demoMode, setDemoMode, apiReady, setApiOpen,
    getModelForRole, setRoleBinding, modelLogs, pushModelLog, clearModelLogs,
    dashscopeConfig, setDashscopeConfig,
  } = useApp();
  const [theme, setTheme] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  useEffect(() => { localStorage.setItem('tqa.theme', theme); }, [theme]);
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState<string | null>(null);
  const [roleTesting, setRoleTesting] = useState<string | null>(null);
  const [asrRecording, setAsrRecording] = useState(false);
  const asrRecRef = useRef<MicRecorder | null>(null);
  const asrRoleRef = useRef<ModelRole | null>(null);
  const [dsDraft, setDsDraft] = useState({ apiKey: dashscopeConfig.apiKey, workspaceId: dashscopeConfig.workspaceId, region: dashscopeConfig.region, enabled: dashscopeConfig.enabled });
  const [toolSel, setToolSel] = useState<Tool | null>(null);
  const [toolDrill, setToolDrill] = useState<'skills' | 'agents' | null>(null);

  /** 千问语音统一配置读取（含前端校验，避免浪费 API 调用） */
  const dsCfg = (): DashScopeCfg | null => {
    const invalid = validateSpeechConfig(dashscopeConfig, {});
    return invalid ? null : (dashscopeConfig as DashScopeCfg);
  };

  /** ASR 测试（Realtime / 文件）：录音 3-8 秒 → 按卡片模型走 WS / HTTP 转写 */
  const startAsrTest = async (role: ModelRole) => {
    const m = getModelForRole(role);
    const needWs = role === 'speech_recognition_realtime';
    const invalid = validateSpeechConfig(dashscopeConfig, { workspace: needWs, model: m.modelId });
    if (invalid) {
      toast(invalid, 'warn');
      return;
    }
    if (!MicRecorder.supported()) {
      toast('当前浏览器不支持麦克风录音（MediaRecorder），无法测试 ASR', 'warn');
      return;
    }
    try {
      const rec = new MicRecorder();
      await rec.start();
      asrRecRef.current = rec;
      setAsrRecording(true);
      asrRoleRef.current = role;
      toast('🎙 录音中，请说"您好，我正在测试天权助手语音识别"（8 秒后自动停止，或再点一次）', 'info');
      window.setTimeout(() => {
        if (asrRecRef.current) void stopAsrTest(role);
      }, 8000);
    } catch (e) {
      toast(`麦克风开启失败：${e instanceof Error ? e.message : e}`, 'warn');
    }
  };

  const stopAsrTest = async (role: ModelRole) => {
    const rec = asrRecRef.current;
    if (!rec) return;
    asrRecRef.current = null;
    setAsrRecording(false);
    setRoleTesting(role);
    const m = getModelForRole(role);
    const preset = TIANQUAN_MODEL_GROUP.find((p) => p.role === role)!;
    const now = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    const cfg = dsCfg();
    if (!cfg) {
      setRoleTesting(null);
      return;
    }
    try {
      const blob = await rec.stop();
      const r = await QwenAsrRealtimeAdapter.transcribeOnce(cfg, m.modelId, blob); /* WebSocket Realtime */
      if (!r.text) throw new Error('未识别到语音内容（请靠近麦克风重试）');
      setRoleBinding(role, { lastTest: { ok: true, message: `识别：${r.text.slice(0, 20)}`, time: now } });
      toast(`✅ ${preset.displayName} 识别结果：${r.text.slice(0, 40)}`);
      pushModelLog({ model: m.displayName, module: '模型与工具', status: '成功', durationMs: r.durationMs, note: role === 'speech_recognition_realtime' ? 'WS Realtime 实测' : 'HTTP 转写实测' });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setRoleBinding(role, { lastTest: { ok: false, message: msg.slice(0, 40), time: now } });
      toast(`${preset.displayName} 测试失败：${friendlySpeechError('', msg).slice(0, 90)}`, 'warn');
      pushModelLog({ model: m.displayName, module: '模型与工具', status: '失败', durationMs: 0, note: msg.slice(0, 40) });
    } finally {
      setRoleTesting(null);
      asrRoleRef.current = null;
    }
  };

  /** 单模型测试：语音卡片全部真实调用千问对应 Adapter；LLM 走智谱 chat */
  const testRoleModel = async (role: ModelRole) => {
    const m = getModelForRole(role);
    const preset = TIANQUAN_MODEL_GROUP.find((p) => p.role === role)!;
    const now = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    /* ASR（Realtime / 文件） */
    if (role === 'speech_recognition_realtime') {
      if (asrRecording) void stopAsrTest(asrRoleRef.current ?? role);
      else void startAsrTest(role);
      return;
    }
    /* TTS Realtime：WS 合成 + PCM 播放，显示首包延迟/音频时长 */
    if (role === 'speech_synthesis_realtime') {
      const invalid = validateSpeechConfig(dashscopeConfig, { model: m.modelId });
      if (invalid) {
        toast(invalid, 'warn');
        return;
      }
      setRoleTesting(role);
      try {
        const r = await QwenTtsRealtimeAdapter.speak(
          dashscopeConfig as DashScopeCfg, m.modelId,
          '您好，我是天权助手，千问语音服务连接正常。',
          { player: new PcmAudioPlayer() },
        );
        setRoleBinding(role, { lastTest: { ok: true, message: `连接成功 · 首包 ${r.firstChunkMs}ms · ${r.audioSec.toFixed(1)}s`, time: now } });
        toast(`✅ ${preset.displayName} 连接成功：首包延迟 ${r.firstChunkMs}ms，音频 ${r.audioSec.toFixed(1)}s`);
        pushModelLog({ model: m.displayName, module: '模型与工具', status: '成功', durationMs: r.durationMs, note: `TTS-Realtime 实测 · 首包 ${r.firstChunkMs}ms` });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        setRoleBinding(role, { lastTest: { ok: false, message: msg.slice(0, 40), time: now } });
        toast(`${preset.displayName} 测试失败：${friendlySpeechError('', msg).slice(0, 90)}`, 'warn');
        pushModelLog({ model: m.displayName, module: '模型与工具', status: '失败', durationMs: 0, note: msg.slice(0, 40) });
      } finally {
        setRoleTesting(null);
      }
      return;
    }
    /* Omni Realtime：Workspace WS 握手实测 */
    if (role === 'realtime_voice') {
      const invalid = validateSpeechConfig(dashscopeConfig, { workspace: true, model: m.modelId });
      if (invalid) {
        toast(invalid, 'warn');
        return;
      }
      setRoleTesting(role);
      try {
        const ms = await qwenWsHandshake(dashscopeConfig as DashScopeCfg, m.modelId, 'omni');
        setRoleBinding(role, { lastTest: { ok: true, message: `Realtime 握手成功 ${ms}ms`, time: now } });
        toast(`✅ ${preset.displayName} Workspace Realtime 握手成功（${ms}ms）；完整对话请到天权助手切 Realtime 模式`);
        pushModelLog({ model: m.displayName, module: '模型与工具', status: '成功', durationMs: ms, note: 'WS 握手实测' });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        setRoleBinding(role, { lastTest: { ok: false, message: msg.slice(0, 40), time: now } });
        toast(`${preset.displayName} 测试失败：${friendlySpeechError('', msg).slice(0, 90)}`, 'warn');
        pushModelLog({ model: m.displayName, module: '模型与工具', status: '失败', durationMs: 0, note: msg.slice(0, 40) });
      } finally {
        setRoleTesting(null);
      }
      return;
    }
    if (!LLM_ROLES.includes(role)) {
      toast('该角色无需单独测试', 'info');
      return;
    }
    if (!apiConfig?.apiKey) {
      toast('请先在上方配置智谱 API Key', 'warn');
      return;
    }
    setRoleTesting(role);
    try {
      await testZhipu({ ...apiConfig, chatModel: m.modelId });
      setRoleBinding(role, { lastTest: { ok: true, message: '连接成功', time: now } });
      toast(`✅ ${preset.displayName}（${m.modelId}）测试通过`);
      pushModelLog({ model: m.displayName, module: '模型与工具', status: '成功', durationMs: 0, note: '连接测试' });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setRoleBinding(role, { lastTest: { ok: false, message: msg.slice(0, 40), time: now } });
      toast(`${preset.displayName} 测试失败：${msg.slice(0, 60)}`, 'warn');
      pushModelLog({ model: m.displayName, module: '模型与工具', status: '失败', durationMs: 0, note: msg.slice(0, 40) });
    } finally {
      setRoleTesting(null);
    }
  };

  const quickTest = async () => {
    if (!apiConfig?.apiKey) {
      setTestMsg('尚未配置 API Key，请先打开 API 配置');
      return;
    }
    setTesting(true);
    setTestMsg(null);
    try {
      await testZhipu(apiConfig);
      setApiConfig({ ...apiConfig, lastTest: { ok: true, message: '连接成功', time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) } });
      setTestMsg('✅ 连接成功：智谱 API 可用');
      toast('✅ 智谱 API 连接测试通过');
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setApiConfig({ ...apiConfig, lastTest: { ok: false, message: msg.slice(0, 60), time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) } });
      setTestMsg(`❌ ${msg}`);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="tqa-root mtq-root" data-theme={theme}>
      {/* ═══ 顶栏 ═══ */}
      <div className="tqa-bar">
        <span className="tqa-tt">模型与工具</span>
        <button className={`tqa-tb${theme === 't1' ? ' active' : ''}`} data-t="t1" onClick={() => setTheme('t1')}>
          <i style={{ background: '#4D6BFE' }} />曜石·蓝焰
        </button>
        <button className={`tqa-tb${theme === 't3' ? ' active' : ''}`} data-t="t3" onClick={() => setTheme('t3')}>
          <i style={{ background: '#DCE9FA' }} />晨雾·琉白
        </button>
        <span style={{ flex: 1 }} />
        <span className="tqa-tb" style={{ cursor: 'default' }}>演示环境 · 数据均为本地模拟</span>
      </div>

      {/* ═══ 动态侧栏 ═══ */}
      <nav className="tqa-sbar">
        <div className="tqa-sb-logo">权</div>
        {NAV.map((g) => (
          <div key={g.label}>
            <div className="tqa-sb-g">{g.label}</div>
            {g.items.map((it) => (
              <button key={it.key} className={`tqa-sb-i${page === it.key ? ' on' : ''}`} onClick={() => setPage(it.key)}>
                <span className="ic"><it.icon size={16} strokeWidth={1.8} /></span>
                <span className="st">{it.name}</span>
              </button>
            ))}
          </div>
        ))}
        <div className="tqa-sb-ft">DEMO · 演示环境<br />数据均为本地模拟</div>
      </nav>

      <div className="mtq-body scrollbar-thin">
      <div className="space-y-4">
        {/* 接入模式：演示开关 / API 配置入口 */}
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-4 px-5 py-4">
            <span className={`flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm ${demoMode ? 'bg-primary-600' : 'bg-amber-500'}`}>
              <Settings2 size={20} />
            </span>
            <div className="min-w-[220px] flex-1">
              <div className="flex items-center gap-2 text-[15px] font-bold text-slate-800">
                平台接入模式
                <span className={`rounded px-1.5 py-px text-[10px] font-semibold ${demoMode ? 'bg-primary-600 text-white' : 'bg-amber-500 text-white'}`}>
                  {demoMode ? '演示模式' : '真实调用'}
                </span>
              </div>
              <div className="mt-0.5 text-[12px] leading-5 text-slate-500">
                {demoMode
                    ? '全部使用内置演示剧本与 Mock 数据，适合汇报展示；关闭开关后将真实调用智谱 GLM 大模型。'
                    : `天权助手（千问 Qwen3-ASR 实时识别 · Qwen3-TTS 实时播报 · 智谱主控 ${apiConfig?.chatModel ?? 'glm-5.3'}${apiReady && apiConfig?.webSearch ? ' · 含联网搜索工具' : ''}）、知识库问答将真实调用智谱 API，呈现模型实际表现。`}
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11.5px]">
              <span className={demoMode ? 'font-semibold text-primary-700' : 'text-slate-400'}>演示</span>
              <button
                onClick={() => {
                  const next = !demoMode;
                  setDemoMode(next);
                  if (!next && !apiConfig?.apiKey) toast('真实调用需要先配置 API Key', 'warn');
                }}
                className={`relative h-6 w-11 rounded-full transition-colors ${demoMode ? 'bg-primary-600' : 'bg-amber-500'}`}
                aria-label="演示开关"
              >
                <span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-all ${demoMode ? 'left-1' : 'left-6'}`} />
              </button>
              <span className={!demoMode ? 'font-semibold text-amber-600' : 'text-slate-400'}>真实</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setApiOpen(true)}
                className="flex items-center gap-1.5 rounded-lg bg-primary-600 px-3.5 py-2 text-[12.5px] font-semibold text-white hover:bg-primary-700"
              >
                <KeyRound size={14} /> API 配置
              </button>
              <button
                onClick={quickTest}
                disabled={testing}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-[12.5px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                {testing ? <Loader2 size={13} className="animate-spin" /> : <PlugZap size={13} />}
                {testing ? '测试中…' : '测试连接'}
              </button>
            </div>
          </div>
          {(apiConfig || testMsg) && (
            <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-5 py-2.5 text-[11.5px] ${
              testMsg?.startsWith('❌') ? 'border-red-100 bg-red-50/50 text-red-600' : 'border-slate-100 bg-slate-50/60 text-slate-500'
            }`}>
              {apiConfig && (
                <span className="flex items-center gap-1">
                  <KeyRound size={11} /> Key：{apiConfig.apiKey.slice(0, 3)}****{apiConfig.apiKey.slice(-4)} · {apiConfig.baseUrl}
                </span>
              )}
              {apiConfig?.lastTest && (
                <span className={`flex items-center gap-1 ${apiConfig.lastTest.ok ? 'text-emerald-600' : 'text-red-500'}`}>
                  {apiConfig.lastTest.ok ? <CircleCheck size={11} /> : <AlertTriangle size={11} />}
                  上次测试 {apiConfig.lastTest.time}：{apiConfig.lastTest.message}
                </span>
              )}
              {testMsg && <span className="font-medium">{testMsg}</span>}
            </div>
          )}
        </div>

        {/* 阿里云百炼 Provider · 千问语音模型（Provider 一次配置，ASR/TTS/Omni 共享） */}
        <div className="card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-400 text-white">
                <Volume2 size={17} />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-800">阿里云百炼 Provider · 千问语音模型组</h2>
                <p className="text-[11.5px] text-slate-400">Provider: dashscope · 一次配置 DashScope API Key，Qwen3-ASR / Qwen3-TTS / Qwen Omni Realtime 共享；Key 仅存本地浏览器</p>
              </div>
            </div>
            <StatusBadge tone={dashscopeConfig.apiKey ? (dashscopeConfig.lastTest?.ok ? 'green' : 'amber') : 'gray'} dot>
              {dashscopeConfig.apiKey ? (dashscopeConfig.lastTest?.ok ? '已连接' : '已配置 · 待测试') : '未配置'}
            </StatusBadge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="password"
              value={dsDraft.apiKey}
              onChange={(e) => setDsDraft({ ...dsDraft, apiKey: e.target.value })}
              placeholder="DashScope API Key（sk-…）"
              className="h-9 min-w-[200px] flex-1 rounded-lg border border-slate-200 px-3 font-mono text-[12px] outline-none focus:border-primary-300"
            />
            <input
              value={dsDraft.workspaceId}
              onChange={(e) => setDsDraft({ ...dsDraft, workspaceId: e.target.value })}
              placeholder="Workspace ID（实时模型必填）"
              className="h-9 min-w-[180px] flex-1 rounded-lg border border-slate-200 px-3 font-mono text-[12px] outline-none focus:border-primary-300"
            />
            <select
              value={dsDraft.region}
              onChange={(e) => setDsDraft({ ...dsDraft, region: e.target.value as 'cn-beijing' | 'ap-southeast-1' })}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[12px] text-slate-700 outline-none"
              title="Region 需与 API Key / Workspace 一致"
            >
              <option value="cn-beijing">华北2（北京）</option>
              <option value="ap-southeast-1">新加坡</option>
            </select>
            <button
              onClick={() => {
                if (!dsDraft.apiKey.trim()) {
                  toast('请先填写 DashScope API Key', 'warn');
                  return;
                }
                setDashscopeConfig({ ...dsDraft, apiKey: dsDraft.apiKey.trim(), workspaceId: dsDraft.workspaceId.trim(), enabled: true, lastTest: { ok: true, message: '已保存（本地）', time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) } });
                toast('✅ 百炼 Provider 已配置（Key 仅存本地浏览器）');
              }}
              className="flex items-center gap-1 rounded-lg bg-primary-600 px-3 py-2 text-[12px] font-semibold text-white hover:bg-primary-700"
            >
              <KeyRound size={13} /> 保存配置
            </button>
          </div>
          <div className="mt-2 text-[10.5px] leading-4 text-slate-400">
            未配置 Key 时，全局天权球与语音链路运行演示模式（Mock Voice）；配置后可启用真实千问语音（真实语音 + 真实 LLM + 模拟业务数据）。Omni Realtime 浏览器端优先 WebRTC，为预留接入位。
          </div>
        </div>

        {/* 智谱AI Provider · 天权助手模型组（Provider → 模型 → 角色绑定） */}
        <div className="card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary-700 to-primary-500 text-white">
                <PlugZap size={17} />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-800">智谱AI Provider · 天权助手模型组</h2>
                <p className="text-[11.5px] text-slate-400">Provider 统一持有 API Key（只配置一次，全部模型共享）· 模型按角色绑定 · 业务代码仅读 ModelRole</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge tone={apiConfig?.lastTest?.ok ? 'green' : apiConfig?.apiKey ? 'amber' : 'gray'} dot>
                {apiConfig?.lastTest?.ok ? '已连接' : apiConfig?.apiKey ? '已配置 · 待测试' : '未配置'}
              </StatusBadge>
              <span className="font-mono text-[10.5px] text-slate-400">zhipu · {apiConfig?.baseUrl ?? 'https://open.bigmodel.cn/api/paas/v4'}</span>
              <button onClick={() => setApiOpen(true)} className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11.5px] font-medium text-slate-600 hover:border-primary-300 hover:text-primary-600">
                <KeyRound size={12} /> 配置 Key
              </button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {TIANQUAN_MODEL_GROUP.map((preset) => {
              const m = getModelForRole(preset.role);
              const isLLM = LLM_ROLES.includes(preset.role);
              return (
                <div key={preset.role} className={`rounded-xl border px-4 py-3 transition ${m.enabled ? 'border-slate-200 bg-white' : 'border-slate-100 bg-slate-50/60 opacity-70'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[13.5px] font-bold text-slate-800">{preset.displayName}</span>
                        {preset.provider === 'dashscope' && (
                          <span className="shrink-0 rounded bg-amber-50 px-1 py-px text-[9px] font-semibold text-amber-600">百炼</span>
                        )}
                      </div>
                      <div className="truncate font-mono text-[10.5px] text-slate-400">{m.modelId}</div>
                    </div>
                    {preset.provider === 'dashscope' ? (
                      <StatusBadge
                        tone={!m.enabled ? 'gray' : m.lastTest ? (m.lastTest.ok ? 'green' : 'red') : 'amber'}
                        dot={m.enabled}
                      >
                        {!m.enabled ? '已禁用' : m.lastTest ? (m.lastTest.ok ? '已测试' : '错误') : '未测试'}
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone={m.enabled ? (apiReady && REAL_ROLES.includes(preset.role) ? 'amber' : 'green') : 'gray'} dot={m.enabled}>
                        {m.enabled ? (apiReady && REAL_ROLES.includes(preset.role) ? '真实调用' : '演示绑定') : '已禁用'}
                      </StatusBadge>
                    )}
                  </div>
                  <div className="mt-2 space-y-0.5 text-[10.5px] leading-4 text-slate-500">
                    <div>能力：{preset.ability}</div>
                    <div>绑定：{preset.bindTarget}</div>
                    <div className="text-slate-400">{preset.note}</div>
                    {m.lastTest && (
                      <div className={m.lastTest.ok ? 'text-emerald-600' : 'text-red-500'}>
                        上次测试 {m.lastTest.time}：{m.lastTest.message}
                      </div>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center gap-1.5 border-t border-slate-50 pt-2.5">
                    <button
                      onClick={() => testRoleModel(preset.role)}
                      disabled={roleTesting === preset.role}
                      className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10.5px] font-medium text-slate-600 hover:border-primary-300 hover:text-primary-600 disabled:opacity-50"
                    >
                      {roleTesting === preset.role
                        ? <Loader2 size={11} className="animate-spin" />
                        : preset.role === 'speech_synthesis_realtime' ? <Volume2 size={11} /> : <PlugZap size={11} />}
                      {preset.role === 'speech_synthesis_realtime'
                        ? '测试播报'
                        : preset.role === 'speech_recognition_realtime' && asrRecording
                          ? '停止录音'
                          : preset.role.startsWith('speech_recognition_realtime') && roleTesting === preset.role
                            ? '识别中…'
                            : '测试'}
                    </button>
                    {isLLM && (
                      <select
                        value={ZHIPU_CHAT_MODELS.includes(m.modelId) || m.modelId === 'glm-5.4' ? m.modelId : ''}
                        onChange={(e) => e.target.value && setRoleBinding(preset.role, { modelId: e.target.value, displayName: e.target.value })}
                        className="rounded-md border border-slate-200 bg-white px-1.5 py-1 font-mono text-[10px] text-primary-700 outline-none"
                        title="更换绑定模型"
                      >
                        <option value="">{m.modelId}</option>
                        {(preset.role === 'multimodal' ? [...ZHIPU_CHAT_MODELS, 'glm-5.4'] : ZHIPU_CHAT_MODELS).map((id) => (
                          <option key={id} value={id}>{id}</option>
                        ))}
                      </select>
                    )}
                    {preset.role.startsWith('speech_recognition_realtime') && (
                      <>
                        <input
                          list="asr-model-options"
                          value={m.modelId}
                          onChange={(e) => setRoleBinding(preset.role, { modelId: e.target.value, displayName: e.target.value ? `ASR · ${e.target.value}` : 'Qwen3-ASR' })}
                          placeholder="ASR 模型 ID"
                          className="w-[104px] rounded-md border border-slate-200 bg-white px-1.5 py-1 font-mono text-[10px] text-primary-700 outline-none focus:border-primary-300"
                          title="ASR 模型 ID（按控制台可用模型填写）"
                        />
                        <datalist id="asr-model-options">
                          <option value="qwen3-asr-flash-realtime" />
                        </datalist>
                      </>
                    )}
                    {preset.role.startsWith('speech_synthesis_realtime') && (
                      <>
                        <input
                          list="tts-model-options"
                          value={m.modelId}
                          onChange={(e) => setRoleBinding(preset.role, { modelId: e.target.value, displayName: e.target.value ? `TTS · ${e.target.value}` : 'Qwen3-TTS' })}
                          placeholder="TTS 模型 ID"
                          className="w-[104px] rounded-md border border-slate-200 bg-white px-1.5 py-1 font-mono text-[10px] text-primary-700 outline-none focus:border-primary-300"
                          title="TTS 模型 ID（按控制台可用模型填写）"
                        />
                        <datalist id="tts-model-options">
                          <option value="qwen3-tts-instruct-flash-realtime" />
                        </datalist>
                      </>
                    )}
                    {preset.role === 'realtime_voice' && (
                      <>
                        <input
                          list="realtime-model-options"
                          value={m.modelId}
                          onChange={(e) => setRoleBinding(preset.role, { modelId: e.target.value, displayName: e.target.value ? `Realtime · ${e.target.value}` : 'Qwen Omni' })}
                          placeholder="Realtime 模型 ID"
                          className="w-[104px] rounded-md border border-slate-200 bg-white px-1.5 py-1 font-mono text-[10px] text-primary-700 outline-none focus:border-primary-300"
                          title="Realtime 模型 ID（按控制台可用模型填写，如 glm-realtime / glm-4-voice）"
                        />
                        <datalist id="realtime-model-options">
                          <option value="qwen3-omni-flash-realtime" />
                          <option value="qwen3.8-omni-flash-realtime" />
                          <option value="qwen-omni-turbo-realtime" />
                        </datalist>
                      </>
                    )}
                    <button
                      onClick={() => setRoleBinding(preset.role, { enabled: !m.enabled })}
                      className={`ml-auto rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${m.enabled ? 'border-emerald-200 bg-emerald-50 text-emerald-600' : 'border-slate-200 text-slate-400'}`}
                    >
                      {m.enabled ? '启用' : '禁用'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 模型调用日志 */}
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <Gauge size={17} />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-800">模型调用日志</h2>
                <p className="text-[11.5px] text-slate-400">真实调用留痕置顶 + 12 个演示案例回放 · 不保存 API Key / 鉴权 / 敏感数据</p>
              </div>
            </div>
            {modelLogs.length > 0 && (
              <button onClick={clearModelLogs} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11.5px] font-medium text-slate-500 hover:bg-slate-50">清空真实日志</button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] text-slate-400">
                  <th className="pb-2 pr-3 font-medium">时间</th>
                  <th className="pb-2 pr-3 font-medium">模型</th>
                  <th className="pb-2 pr-3 font-medium">业务模块</th>
                  <th className="pb-2 pr-3 font-medium">请求 ID</th>
                  <th className="pb-2 pr-3 font-medium">状态</th>
                  <th className="pb-2 pr-3 font-medium">耗时</th>
                  <th className="pb-2 font-medium">Token / 备注</th>
                </tr>
              </thead>
              <tbody>
                {modelLogs.slice(0, 12).map((l) => (
                  <tr key={l.id} className="border-b border-slate-50">
                    <td className="py-1.5 pr-3 font-mono text-slate-400">{l.time}</td>
                    <td className="py-1.5 pr-3 font-medium text-slate-700">{l.model}</td>
                    <td className="py-1.5 pr-3 text-slate-500">{l.module}</td>
                    <td className="py-1.5 pr-3 font-mono text-slate-400">{l.id}</td>
                    <td className="py-1.5 pr-3">
                      <StatusBadge tone={l.status === '成功' ? 'green' : 'red'}>{l.status}</StatusBadge>
                    </td>
                    <td className="py-1.5 pr-3 tabular-nums text-slate-500">{l.durationMs}ms</td>
                    <td className="py-1.5 text-slate-400">{l.tokens ? `${l.tokens} tokens` : l.note ?? '—'}</td>
                  </tr>
                ))}
                {MOCK_LOGS.map((l) => (
                  <tr key={l.id} className="border-b border-slate-50 bg-slate-50/40">
                    <td className="py-1.5 pr-3 font-mono text-slate-400">回放 {l.time}</td>
                    <td className="py-1.5 pr-3 font-medium text-slate-700">{l.model}</td>
                    <td className="py-1.5 pr-3 text-slate-500">{l.module}</td>
                    <td className="py-1.5 pr-3 font-mono text-slate-400">{l.id}</td>
                    <td className="py-1.5 pr-3">
                      <StatusBadge tone="green">{l.status}</StatusBadge>
                    </td>
                    <td className="py-1.5 pr-3 tabular-nums text-slate-500">{l.durationMs}ms</td>
                    <td className="py-1.5 text-slate-400">{l.tokens} tokens · {l.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 模型 */}
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white">
                <Cpu size={16} />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-800">模型中心</h2>
                <p className="text-[11.5px] text-slate-400">
                  演示模式下预置模型均为模拟连接 · 可在上方「API 配置」接入智谱开放平台，关闭演示开关后真实调用
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11.5px] font-medium text-emerald-700">
                <KeyRound size={12} /> 无需 API Key
              </span>
              <DemoBadge />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-3">
            {MODELS.map((m) => (
              <div key={m.id} className="card card-hover border-slate-200 p-4">
                <div className="flex items-start justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-600 to-primary-400 text-white">
                    <Cpu size={18} />
                  </span>
                  {apiReady ? (
                    <StatusBadge tone="amber" dot>真实调用</StatusBadge>
                  ) : (
                    <StatusBadge tone="green" dot>已连接</StatusBadge>
                  )}
                </div>
                <div className="mt-2.5 text-[15px] font-bold text-slate-800">{m.name}</div>
                <div className="text-[11px] text-primary-600">{m.type}</div>
                <p className="mt-1.5 line-clamp-2 min-h-[32px] text-[11.5px] leading-4 text-slate-500">{m.desc}</p>
                <div className="mt-2 flex items-end justify-between">
                  <div className="text-[10.5px] leading-4 text-slate-400">
                    <div>上下文 {m.contextLen} · 延迟 {m.latency}</div>
                    <div>累计调用 {m.calls.toLocaleString()} 次</div>
                  </div>
                  <Sparkline data={m.trend} width={80} height={30} />
                </div>
                <div className="mt-2 border-t border-slate-50 pt-2 text-[10.5px] text-slate-400">
                  绑定智能体 {agents.filter((a) => a.modelId === m.id).length} 个
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Agent 模型绑定 */}
        <div className="card p-5">
          <div className="mb-3 flex items-center gap-2">
            <Link2 size={15} className="text-primary-600" />
            <h2 className="text-[14px] font-bold text-slate-800">智能体模型绑定</h2>
            <span className="text-[11px] text-slate-400">修改后智能体广场与详情页卡片同步更新</span>
          </div>
          <div className="grid grid-cols-3 gap-x-6 gap-y-1.5">
            {agents.filter((a) => a.published).map((a) => (
              <div key={a.id} className="flex items-center gap-2.5 rounded-lg border border-slate-100 px-3 py-2">
                <AgentAvatar agent={a} size={28} showStatus />
                <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-slate-700">{a.name}</span>
                <select
                  value={a.modelId}
                  onChange={(e) => {
                    updateAgent(a.id, { modelId: e.target.value });
                    toast(`「${a.short}」模型已切换为 ${MODELS.find((m) => m.id === e.target.value)?.name}`);
                  }}
                  className="shrink-0 rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[11.5px] font-medium text-primary-700 outline-none"
                >
                  {MODELS.filter((m) => ['glm-5.3', 'glm-5.3-flash', 'glm-5.4'].includes(m.id)).map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>

        {/* 工具 */}
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Wrench size={16} />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-800">工具中心</h2>
                <p className="text-[11.5px] text-slate-400">{TOOLS.length} 个预置工具 · 与智能体广场装配同源 · 点击卡片查看定义（Schema + 程序 + 描述）</p>
              </div>
            </div>
            <button
              onClick={() => toast('全部工具连接正常（演示环境）', 'info')}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11.5px] font-medium text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw size={12} /> 健康检查
            </button>
          </div>
          <div className="grid grid-cols-5 gap-3">
            {TOOLS.map((t) => (
              <div
                key={t.id}
                className="card card-hover cursor-pointer border-slate-200 p-3.5 hover:ring-1 hover:ring-emerald-200"
                onClick={() => setToolSel(t)}
                title="查看工具定义（描述 / Schema / 程序）"
              >
                <div className="flex items-start justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <Wrench size={16} />
                  </span>
                  <span className="flex items-center gap-0.5 text-[10px] font-medium text-emerald-600">
                    <CircleCheck size={10} /> Connected
                  </span>
                </div>
                <div className="mt-2 font-mono text-[12.5px] font-bold text-slate-700">{t.name}</div>
                <p className="mt-1 line-clamp-2 min-h-[28px] text-[10.5px] leading-[14px] text-slate-400">{t.desc}</p>
                <div className="mt-2 flex items-center justify-between border-t border-slate-50 pt-2 text-[10px] text-slate-400">
                  <span className="flex items-center gap-0.5">
                    <Zap size={9} className="text-amber-500" /> {t.calls.toLocaleString()} 次调用
                  </span>
                  <span className="flex items-center gap-1.5" title="Skill=技能库中引用该工具的 Skill 数；智能体=白名单含该工具的智能体（含自定义，实时联动）">
                    <span className="flex items-center gap-0.5">
                      <ChevronRight size={9} /> {SKILLS.filter((s) => s.toolIds.includes(t.id)).length} Skill
                    </span>
                    <span className="flex items-center gap-0.5">
                      <ChevronRight size={9} /> {[...agents, ...customAgents].filter((a) => a.toolIds.includes(t.id)).length} 智能体
                    </span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 工具定义详情抽屉（Schema + 程序 + 描述） */}
        {toolSel && toolSel.def && (
          <div className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-[2px]" onClick={() => setToolSel(null)}>
            <aside
              className="absolute bottom-0 right-0 top-0 flex w-[560px] max-w-[92vw] animate-page-in flex-col bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><Wrench size={18} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-bold text-slate-800">{toolSel.name}</span>
                    <StatusBadge tone="green" dot>Connected</StatusBadge>
                  </div>
                  <div className="mt-0.5 font-mono text-[10.5px] text-slate-400">
                    {toolSel.id} · {toolSel.def.kind === 'bash' ? 'Bash 工具（沙箱脚本）' : 'Schema + 程序 + 描述'}
                  </div>
                </div>
                <button onClick={() => setToolSel(null)} className="rounded-lg border border-slate-200 px-2 py-1 text-[12px] text-slate-500 hover:bg-slate-50">✕</button>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                <section>
                  <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-400">描述 · DESCRIPTION</div>
                  <p className="rounded-xl bg-slate-50 p-3 text-[12px] leading-5 text-slate-600">{toolSel.def.description}</p>
                </section>
                {toolSel.def.schema && (
                  <section>
                    <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-400">SCHEMA · JSON SCHEMA</div>
                    <pre className="overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-[10.5px] leading-5 text-slate-100">{toolSel.def.schema}</pre>
                  </section>
                )}
                <section>
                  <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-400">PROGRAM · {toolSel.def.kind === 'bash' ? 'BASH' : 'PYTHON'}</div>
                  <pre className="overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-[10.5px] leading-5 text-slate-100">{toolSel.def.program}</pre>
                </section>
                <section className="grid grid-cols-3 gap-2 pb-2">
                  <div className="rounded-xl border border-slate-100 p-3 text-center">
                    <div className="text-[16px] font-bold tabular-nums text-slate-800">{toolSel.calls.toLocaleString()}</div>
                    <div className="mt-0.5 text-[10.5px] text-slate-400">累计调用</div>
                  </div>
                  <button
                    onClick={() => setToolDrill((v) => (v === 'skills' ? null : 'skills'))}
                    className={`rounded-xl border p-3 text-center transition-colors ${toolDrill === 'skills' ? 'border-primary-300 bg-primary-50' : 'border-slate-100 hover:border-primary-200'}`}
                    title="点击查看装配该工具的 Skill"
                  >
                    <div className="text-[16px] font-bold tabular-nums text-slate-800">{SKILLS.filter((s) => s.toolIds.includes(toolSel.id)).length}</div>
                    <div className="mt-0.5 text-[10.5px] text-slate-400">绑定 Skill ▾</div>
                  </button>
                  <button
                    onClick={() => setToolDrill((v) => (v === 'agents' ? null : 'agents'))}
                    className={`rounded-xl border p-3 text-center transition-colors ${toolDrill === 'agents' ? 'border-emerald-300 bg-emerald-50' : 'border-slate-100 hover:border-emerald-200'}`}
                    title="点击查看装配该工具的智能体"
                  >
                    <div className="text-[16px] font-bold tabular-nums text-slate-800">{[...agents, ...customAgents].filter((a) => a.toolIds.includes(toolSel.id)).length}</div>
                    <div className="mt-0.5 text-[10.5px] text-slate-400">装配智能体 ▾</div>
                  </button>
                </section>
                {toolDrill === 'skills' && (
                  <section className="pb-2">
                    <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-400">装配该工具的 SKILL</div>
                    <div className="flex flex-wrap gap-1.5">
                      {SKILLS.filter((s) => s.toolIds.includes(toolSel.id)).map((s) => (
                        <span key={s.id} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600">
                          {s.name}<i className="font-mono text-[9.5px] not-italic text-slate-400">{s.id}</i>
                        </span>
                      ))}
                      {SKILLS.filter((s) => s.toolIds.includes(toolSel.id)).length === 0 && (
                        <span className="text-[11px] text-slate-400">该工具暂未被任何 Skill 装配（可由智能体白名单直接授权）</span>
                      )}
                    </div>
                  </section>
                )}
                {toolDrill === 'agents' && (
                  <section className="pb-2">
                    <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-400">装配该工具的智能体（内置 + 自定义实时同步）</div>
                    <div className="flex flex-wrap gap-1.5">
                      {[...agents, ...customAgents].filter((a) => a.toolIds.includes(toolSel.id)).map((a) => (
                        <span key={a.id} className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] ${agents.some((x) => x.id === a.id) ? 'border-slate-200 bg-slate-50 text-slate-600' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
                          {a.name}{!agents.some((x) => x.id === a.id) && <i className="not-italic text-[9px]">自定义</i>}
                        </span>
                      ))}
                      {[...agents, ...customAgents].filter((a) => a.toolIds.includes(toolSel.id)).length === 0 && (
                        <span className="text-[11px] text-slate-400">暂无智能体装配——可在智能体广场的自定义智能体白名单中授权</span>
                      )}
                    </div>
                  </section>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
