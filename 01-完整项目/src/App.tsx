import { useEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './store/AppContext';
import type { PageKey } from './types';
import SplashScreen from './components/SplashScreen';
import ApiConfigModal from './components/ApiConfigModal';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import ScreenPage from './pages/screen';
import TianquanAssistantPage from './pages/tianquan';
import AgentSquare from './pages/agents';
import SkillCenter from './pages/skills';
import DataFusion from './pages/datafusion';
import MultimodalCenter from './pages/multimodal';
import ZcodeDev from './pages/ZcodeDev';
import KnowledgeBase from './pages/knowledge';
import Evaluation from './pages/Evaluation';
import ModelsTools from './pages/ModelsTools';
import SystemAdmin from './pages/SystemAdmin';
import TianquanOrb from './global/TianquanOrb';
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
  'zcode', 'knowledge', 'evaluation', 'models', 'admin',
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
      {page === 'dashboard' || page === 'tianquan' || page === 'agents' || page === 'skills' || page === 'datafusion' || page === 'multimodal' || page === 'knowledge' ? (
        /* 态势大屏 / 天权助手 / 智能体广场 = 全屏沉浸页（自带动态侧栏/顶栏，不套全局壳） */
        <>
          {page === 'dashboard' && <ScreenPage />}
          {page === 'tianquan' && <TianquanAssistantPage />}
          {page === 'agents' && <AgentSquare />}
          {page === 'skills' && <SkillCenter />}
          {page === 'datafusion' && <DataFusion />}
          {page === 'multimodal' && <MultimodalCenter />}
          {page === 'knowledge' && <KnowledgeBase />}
          <Toasts />
          <ApiConfigModal />
          {showSplash && <SplashScreen onEnter={enterSystem} />}
        </>
      ) : (
        <>
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <Header />
            <main key={page} className="min-h-0 flex-1 animate-page-in overflow-hidden">
              {page === 'zcode' && <ZcodeDev />}
              {page === 'evaluation' && <Evaluation />}
              {page === 'models' && <ModelsTools />}
              {page === 'admin' && <SystemAdmin />}
            </main>
          </div>
          <Toasts />
          {/* Tianquan Global Agent：根层级常驻，页面切换不销毁全局语音会话（天权全屏页内已有专属光球，隐藏全局球） */}
          {!showSplash && <TianquanOrb />}
          <ApiConfigModal />
          {showSplash && <SplashScreen onEnter={enterSystem} />}
        </>
      )}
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
