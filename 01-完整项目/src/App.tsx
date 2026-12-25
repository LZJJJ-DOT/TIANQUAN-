import { useEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './store/AppContext';
import type { PageKey } from './types';
import SplashScreen from './components/SplashScreen';
import ApiConfigModal from './components/ApiConfigModal';
import ScreenPage from './pages/screen';
import TianquanAssistantPage from './pages/tianquan';
import AgentSquare from './pages/agents';
import SkillCenter from './pages/skills';
import DataFusion from './pages/datafusion';
import MultimodalCenter from './pages/multimodal';
import KnowledgeBase from './pages/knowledge';
import EvaluationPage from './pages/evaluation';
import ModelsTools from './pages/ModelsTools';
import SystemAdmin from './pages/SystemAdmin';
import { CircleCheck, Info, AlertTriangle } from 'lucide-react';

function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-[100] flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`animate-msg-in flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-medium shadow-pop ${
            t.type === 'success'
              ? 'bg-slate-800 text-white'
              : t.type === 'warn'
                ? 'bg-amber-500 text-white'
                : 'bg-white text-slate-700 ring-1 ring-slate-200'
          }`}
        >
          {t.type === 'success' ? <CircleCheck size={15} className="text-emerald-400" /> : t.type === 'warn' ? <AlertTriangle size={15} /> : <Info size={15} className="text-primary-500" />}
          {t.text}
        </div>
      ))}
    </div>
  );
}

const VALID_PAGES: PageKey[] = [
  'dashboard', 'tianquan', 'agents', 'skills', 'datafusion', 'multimodal',
  'knowledge', 'evaluation', 'models', 'admin',
];

/** 轻量 hash 路由：#/tianquan、#/tianquan?task=xxx 等，支持演示深链 */
function useHashRoute() {
  const { page, setPage } = useApp();
  const lastSync = useRef<string | null>(null);
  const pendingHash = useRef(false);
  const pageRef = useRef(page);
  pageRef.current = page;

  useEffect(() => {
    const applyHash = () => {
      const h = window.location.hash.replace(/^#\/?/, '').split('?')[0] as PageKey;
      if (VALID_PAGES.includes(h)) {
        if (h !== pageRef.current) pendingHash.current = true;
        lastSync.current = h;
        setPage(h);
      }
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, [setPage]);

  useEffect(() => {
    // 启动页/API 配置 hash（#/welcome、#/api）期间不回写，避免覆盖入口
    const hashPage = window.location.hash.replace(/^#\/?/, '').split('?')[0];
    if (hashPage === 'welcome' || hashPage === 'api') return;
    // 页面变化来自 hash 时无需回写，避免与初始 hash 解析互相覆盖
    if (pendingHash.current) {
      if (page === lastSync.current) pendingHash.current = false;
      return;
    }
    lastSync.current = page;
    const q = window.location.hash.includes('?') ? `?${window.location.hash.split('?')[1]}` : '';
    window.history.replaceState(null, '', `#/${page}${q}`);
  }, [page]);
}

function Shell() {
  const { page, setApiOpen } = useApp();
  useHashRoute();

  /* 侧栏钉住：仅当指针真正处于收起态条带内（x<56）才挂 sbar-pin（类在 body 上跨页面存活，
   * 修复页面切换重挂载侧栏后静止鼠标 :hover 不重算导致的“先收起再展开”闪烁）。
   * 注意不能放宽到展开宽度 216——那会把内容区第一列（按钮密集区）全部变成误触命中区。 */
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      document.body.classList.toggle('sbar-pin', e.clientX < 56);
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  /* ===== 「天权」启动页（方案B：顶层状态，不改既有路由） ===== */
  /* 带 ?demo= 参数的演示深链、或直达 #/api 配置时，跳过启动页 */
  const [showSplash, setShowSplash] = useState(
    () => !/[?&]demo=/.test(window.location.hash) && window.location.hash.replace(/^#\/?/, '').split('?')[0] !== 'api',
  );

  /* #/welcome：随时重新进入启动页；#/api：打开 API 配置（均不刷新、不重置任何数据） */
  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.replace(/^#\/?/, '').split('?')[0];
      if (h === 'welcome') setShowSplash(true);
      if (h === 'api') setApiOpen(true);
    };
    onHash();
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const enterSystem = () => {
    setShowSplash(false);
    /* 清理 #/welcome，避免刷新后又回到启动页 */
    if (window.location.hash.replace(/^#\/?/, '').split('?')[0] === 'welcome') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };
  return (
    <div className="flex h-screen overflow-hidden bg-[#F3F5F9]">
      {page === 'dashboard' || page === 'tianquan' || page === 'agents' || page === 'skills' || page === 'datafusion' || page === 'multimodal' || page === 'knowledge' || page === 'evaluation' || page === 'models' || page === 'admin' ? (
        /* 全站十页均为全屏沉浸页（自带动态侧栏/顶栏，不套全局壳；运营两页经 opsShell 覆写旧色板） */
        <>
          {/* 天权助手常驻挂载：切页仅隐藏不清空（会话/进程面板跨页存活，仅新建或切换任务时重置）；
              深链 ?task= 由页面内 hashchange 响应（常驻后不再重走 boot） */}
          <div style={{ display: page === 'tianquan' ? 'contents' : 'none' }}>
            <TianquanAssistantPage />
          </div>
          {page === 'dashboard' && <ScreenPage />}
          {page === 'agents' && <AgentSquare />}
          {page === 'skills' && <SkillCenter />}
          {page === 'datafusion' && <DataFusion />}
          {page === 'multimodal' && <MultimodalCenter />}
          {page === 'knowledge' && <KnowledgeBase />}
          {page === 'evaluation' && <EvaluationPage />}
          {page === 'models' && <ModelsTools />}
          {page === 'admin' && <SystemAdmin />}
          <Toasts />
          <ApiConfigModal />
          {showSplash && <SplashScreen onEnter={enterSystem} />}
        </>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
