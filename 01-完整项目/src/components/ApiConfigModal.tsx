import { useMemo, useState } from 'react';
import { X, Eye, EyeOff, PlugZap, KeyRound, Globe, Bot, Search, Loader2, CircleCheck, AlertTriangle, Trash2, Save, Info } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { DEFAULT_BASE_URL, ZHIPU_CHAT_MODELS, testZhipu } from '../llm/zhipuClient';
import type { ApiConfig } from '../types';

const EMPTY: ApiConfig = { apiKey: '', baseUrl: DEFAULT_BASE_URL, chatModel: 'glm-5.3', webSearch: true };

export default function ApiConfigModal() {
  const { apiOpen, setApiOpen, apiConfig, setApiConfig, demoMode, setDemoMode, toast } = useApp();
  const [draft, setDraft] = useState<ApiConfig>(apiConfig ?? EMPTY);
  const [showKey, setShowKey] = useState(false);
  const [customModel, setCustomModel] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const modelPreset = useMemo(() => ZHIPU_CHAT_MODELS.includes(draft.chatModel), [draft.chatModel]);

  if (!apiOpen) return null;

  const close = () => {
    setApiOpen(false);
    if (window.location.hash.replace(/^#\/?/, '').split('?')[0] === 'api') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const maskKey = (k: string) => (k ? `${k.slice(0, 3)}${'•'.repeat(Math.max(4, Math.min(16, k.length - 7)))}${k.slice(-4)}` : '未配置');

  const doTest = async () => {
    if (!draft.apiKey.trim()) {
      setTestResult({ ok: false, message: '请先填写 API Key' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const reply = await testZhipu(draft);
      const okMsg = `连接成功 · 模型 ${draft.chatModel} 回复：${reply}`;
      setTestResult({ ok: true, message: okMsg });
      setApiConfig({ ...draft, lastTest: { ok: true, message: '连接成功', time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) } });
      toast('✅ 智谱 API 连接测试通过');
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setTestResult({ ok: false, message: msg });
    } finally {
      setTesting(false);
    }
  };

  const doSave = () => {
    if (!draft.apiKey.trim()) {
      toast('请先填写 API Key 再保存', 'warn');
      return;
    }
    setApiConfig({ ...draft, apiKey: draft.apiKey.trim(), baseUrl: draft.baseUrl.trim() || DEFAULT_BASE_URL });
    toast('✅ API 配置已保存（本地浏览器存储）');
    close();
  };

  const doClear = () => {
    setApiConfig(null);
    setDraft(EMPTY);
    setTestResult(null);
    toast('已清除 API 配置，恢复纯演示模式', 'info');
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/40 p-6" onClick={close}>
      <div className="max-h-[88vh] w-[600px] overflow-y-auto scrollbar-thin rounded-2xl bg-white shadow-pop animate-msg-in" onClick={(e) => e.stopPropagation()}>
        {/* 头部 */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white">
              <PlugZap size={19} />
            </span>
            <div>
              <div className="text-[16px] font-bold text-slate-800">智谱AI Provider 配置</div>
              <div className="text-[11px] text-slate-400">模型与工具中心 · 配置一次 Key，全部智谱模型（ASR / TTS / LLM / 多模态）共享</div>
            </div>
          </div>
          <button onClick={close} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100">
            <X size={17} />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          {/* 演示开关 */}
          <div className={`rounded-xl border px-4 py-3.5 ${demoMode ? 'border-primary-100 bg-primary-50/40' : 'border-amber-200 bg-amber-50/50'}`}>
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-slate-800">
                  演示开关
                  <span className={`rounded px-1.5 py-px text-[10px] font-semibold ${demoMode ? 'bg-primary-600 text-white' : 'bg-amber-500 text-white'}`}>
                    {demoMode ? '演示模式 开启' : '已关闭 · 真实调用'}
                  </span>
                </div>
                <div className="mt-1 text-[11.5px] leading-5 text-slate-500">
                  {demoMode
                    ? '开启时：全部使用内置演示剧本（Mock 数据），适合汇报展示。'
                    : '关闭时：天权助手、指挥中心对话、知识库问答将真实调用下方配置的智谱大模型，呈现模型实际表现。'}
                </div>
              </div>
              <button
                onClick={() => {
                  const next = !demoMode;
                  setDemoMode(next);
                  if (!next && !apiConfig?.apiKey) toast('真实调用需要先配置 API Key', 'warn');
                }}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${demoMode ? 'bg-primary-600' : 'bg-amber-500'}`}
                aria-label="演示开关"
              >
                <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${demoMode ? 'left-1' : 'left-6'}`} />
              </button>
            </div>
          </div>

          {/* API Key */}
          <div>
            <div className="mb-1.5 flex items-center gap-1 text-[12.5px] font-semibold text-slate-700">
              <KeyRound size={13} className="text-primary-600" /> API Key
            </div>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={draft.apiKey}
                onChange={(e) => setDraft((d) => ({ ...d, apiKey: e.target.value }))}
                placeholder="在 open.bigmodel.cn 的 API Keys 页面创建并复制（仅存于本地浏览器）"
                className="inp pr-9 font-mono text-[12px]"
                autoComplete="off"
              />
              <button onClick={() => setShowKey((v) => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {apiConfig?.apiKey && (
              <div className="mt-1 text-[10.5px] text-slate-400">已保存：{maskKey(apiConfig.apiKey)}</div>
            )}
          </div>

          {/* Base URL */}
          <div>
            <div className="mb-1.5 flex items-center gap-1 text-[12.5px] font-semibold text-slate-700">
              <Globe size={13} className="text-primary-600" /> 接口地址 Base URL
            </div>
            <input
              value={draft.baseUrl}
              onChange={(e) => setDraft((d) => ({ ...d, baseUrl: e.target.value }))}
              placeholder={DEFAULT_BASE_URL}
              className="inp font-mono text-[12px]"
            />
            <div className="mt-1 text-[10.5px] leading-4 text-slate-400">
              默认直连 open.bigmodel.cn；如遇浏览器跨域(CORS)限制，可改为自建反向代理地址。
            </div>
          </div>

          {/* 模型 */}
          <div>
            <div className="mb-1.5 flex items-center gap-1 text-[12.5px] font-semibold text-slate-700">
              <Bot size={13} className="text-primary-600" /> 对话模型
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {ZHIPU_CHAT_MODELS.map((m) => (
                <button
                  key={m}
                  onClick={() => { setDraft((d) => ({ ...d, chatModel: m })); setCustomModel(false); }}
                  className={`rounded-lg border px-2.5 py-1.5 font-mono text-[11.5px] transition ${
                    !customModel && draft.chatModel === m
                      ? 'border-primary-300 bg-primary-50 font-semibold text-primary-700'
                      : 'border-slate-200 bg-white text-slate-500 hover:border-primary-200'
                  }`}
                >
                  {m}
                </button>
              ))}
              <button
                onClick={() => setCustomModel(true)}
                className={`rounded-lg border px-2.5 py-1.5 text-[11.5px] transition ${
                  customModel ? 'border-primary-300 bg-primary-50 font-semibold text-primary-700' : 'border-slate-200 bg-white text-slate-500 hover:border-primary-200'
                }`}
              >
                自定义…
              </button>
              {customModel && (
                <input
                  value={draft.chatModel}
                  onChange={(e) => setDraft((d) => ({ ...d, chatModel: e.target.value }))}
                  placeholder="模型 ID，如 glm-5.3v"
                  className="inp w-44 py-1.5 font-mono text-[11.5px]"
                />
              )}
            </div>
          </div>

          {/* BIGMODEL 工具 */}
          <div>
            <div className="mb-1.5 flex items-center gap-1 text-[12.5px] font-semibold text-slate-700">
              <Search size={13} className="text-primary-600" /> BIGMODEL 工具能力
            </div>
            <button
              onClick={() => setDraft((d) => ({ ...d, webSearch: !d.webSearch }))}
              className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                draft.webSearch ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-white'
              }`}
            >
              <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${draft.webSearch ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${draft.webSearch ? 'left-4' : 'left-0.5'}`} />
              </span>
              <div className="min-w-0">
                <div className="text-[12.5px] font-semibold text-slate-700">联网搜索工具（web_search）</div>
                <div className="text-[10.5px] text-slate-400">真实调用时随请求启用智谱 tools: web_search，模型可检索公开网络信息并标注来源</div>
              </div>
            </button>
          </div>

          {/* 测试连接 */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="text-[12px] font-semibold text-slate-600">连接测试（使用当前填写的配置）</div>
              <button
                onClick={doTest}
                disabled={testing}
                className="flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-primary-700 disabled:opacity-50"
              >
                {testing ? <Loader2 size={13} className="animate-spin" /> : <PlugZap size={13} />}
                {testing ? '测试中…' : '测试连接'}
              </button>
            </div>
            {testResult && (
              <div className={`mt-2 flex items-start gap-1.5 rounded-lg px-3 py-2 text-[11.5px] leading-5 ${testResult.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
                {testResult.ok ? <CircleCheck size={13} className="mt-0.5 shrink-0" /> : <AlertTriangle size={13} className="mt-0.5 shrink-0" />}
                {testResult.message}
              </div>
            )}
            {!testResult && apiConfig?.lastTest && (
              <div className="mt-1.5 text-[10.5px] text-slate-400">
                上次测试（{apiConfig.lastTest.time}）：{apiConfig.lastTest.message}
              </div>
            )}
          </div>

          {/* 说明 */}
          <div className="flex items-start gap-2 rounded-xl border border-dashed border-slate-200 px-4 py-2.5 text-[10.5px] leading-4 text-slate-400">
            <Info size={13} className="mt-0.5 shrink-0" />
            API Key 仅保存在您本地浏览器（localStorage），仅从本浏览器直接调用智谱接口，平台不经过任何中间服务器；
            真实调用产生的消耗计入您的智谱账户。演示剧本与 Mock 数据不受影响。
          </div>
        </div>

        {/* 底部操作 */}
        <div className="flex items-center justify-between border-t border-slate-100 px-6 py-3.5">
          <button onClick={doClear} className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-[12px] font-medium text-slate-500 hover:bg-red-50 hover:text-red-600">
            <Trash2 size={13} /> 清除配置
          </button>
          <div className="flex gap-2">
            <button onClick={close} className="rounded-lg border border-slate-200 px-4 py-2 text-[12.5px] font-medium text-slate-500 hover:bg-slate-50">取消</button>
            <button onClick={doSave} className="flex items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-primary-700">
              <Save size={13} /> 保存配置
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
