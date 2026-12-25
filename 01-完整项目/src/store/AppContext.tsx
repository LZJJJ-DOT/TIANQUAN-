import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Agent, ApiConfig, ModelLogEntry, ModelRole, Notification, PageKey, RoleBinding, TaskRecord } from '../types';
import { AGENTS_BASE } from '../data/agents';
import { loadCustomAgents, saveCustomAgents } from '../data/customAgents';
import { TASKS_BASE, NOTIFICATIONS_BASE } from '../data/misc';
import { TIANQUAN_MODEL_GROUP, SYSTEM_DEFAULT_LLM, SYSTEM_DEFAULT_VISION } from '../data/modelRegistry';

export interface Toast {
  id: number;
  text: string;
  type: 'success' | 'info' | 'warn';
}

interface AppCtx {
  page: PageKey;
  setPage: (p: PageKey) => void;
  /** 全局主题（t1 深色 / t3 浅色）——全局单一来源，任何页切换全站即时同步（含常驻挂载的天权页） */
  theme: 't1' | 't3';
  setTheme: (t: 't1' | 't3') => void;
  agents: Agent[];
  updateAgent: (id: string, patch: Partial<Agent>) => void;
  publishAgent: (id: string) => void;
  getAgent: (id: string) => Agent | undefined;
  /** 本地创建的自定义智能体（广场三档创建；模型与工具等页联动可见） */
  customAgents: Agent[];
  addCustomAgent: (a: Agent) => void;
  patchCustomAgent: (id: string, patch: Partial<Agent>) => void;
  tasks: TaskRecord[];
  addTask: (t: Omit<TaskRecord, 'id'>) => string;
  updateTask: (id: string, patch: Partial<TaskRecord>) => void;
  toggleFavorite: (id: string) => void;
  activeTaskId: string | null;
  setActiveTaskId: (id: string | null) => void;
  /** 递增以触发任务回放（历史遗留，兼容保留） */
  playToken: number;
  playTask: (taskId: string) => void;
  notifications: Notification[];
  markAllRead: () => void;
  toasts: Toast[];
  toast: (text: string, type?: Toast['type']) => void;
  /** 详情智能体（广场/研发页共用） */
  detailAgentId: string | null;
  setDetailAgentId: (id: string | null) => void;
  /* ===== 智谱 API 接入（真实调用模式） ===== */
  /** API 配置（null=未配置），持久化于 localStorage */
  apiConfig: ApiConfig | null;
  setApiConfig: (c: ApiConfig | null) => void;
  /** 演示开关：true=演示模式（内置剧本），false=真实调用智谱 API */
  demoMode: boolean;
  setDemoMode: (v: boolean) => void;
  /** 真实调用就绪：演示关闭且已配置 Key */
  apiReady: boolean;
  /** API 配置弹窗开合 */
  apiOpen: boolean;
  setApiOpen: (v: boolean) => void;
  /* ===== 阿里云百炼 Provider（千问语音唯一 Provider：Key + Workspace + Region） ===== */
  dashscopeConfig: import('../llm/qwenRealtime').DashScopeCfg & { lastTest?: { ok: boolean; message: string; time: string } };
  setDashscopeConfig: (c: import('../llm/qwenRealtime').DashScopeCfg & { lastTest?: { ok: boolean; message: string; time: string } }) => void;
  /** CurrentPageContext：天权 Global Agent 感知用户当前页面/选中对象/任务 */
  getPageContext: () => { currentModule: string; currentRoute: string; currentAgentId: string | null; currentTaskId: string | null };
  /* ===== 模型角色绑定（Provider → 模型 → 角色） ===== */
  roleBindings: Partial<Record<ModelRole, RoleBinding>>;
  setRoleBinding: (role: ModelRole, patch: Partial<RoleBinding>) => void;
  /** 按角色读取模型（业务代码禁止硬编码模型 ID） */
  getModelForRole: (role: ModelRole) => { modelId: string; displayName: string; enabled: boolean; lastTest?: RoleBinding['lastTest'] };
  /* ===== 模型调用日志（禁止记录 Key / 鉴权 / 敏感数据） ===== */
  modelLogs: ModelLogEntry[];
  pushModelLog: (entry: Omit<ModelLogEntry, 'id' | 'time'>) => void;
  clearModelLogs: () => void;
}

const Ctx = createContext<AppCtx | null>(null);

export const useApp = (): AppCtx => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [page, setPageState] = useState<PageKey>('dashboard');
  /* ===== 全局主题（单一来源 + localStorage 持久化；各页 useApp 消费，杜绝跨页不同步/闪烁） ===== */
  const [theme, setThemeState] = useState<'t1' | 't3'>(() => (localStorage.getItem('tqa.theme') === 't3' ? 't3' : 't1'));
  const setTheme = useCallback((t: 't1' | 't3') => {
    setThemeState(t);
    try { localStorage.setItem('tqa.theme', t); } catch { /* 忽略存储异常 */ }
  }, []);
  const [agents, setAgents] = useState<Agent[]>(AGENTS_BASE);
  const [customAgents, setCustomAgents] = useState<Agent[]>(loadCustomAgents);
  const addCustomAgent = useCallback((a: Agent) => { setCustomAgents((xs) => [a, ...xs]); }, []);
  const patchCustomAgent = useCallback((id: string, patch: Partial<Agent>) => {
    setCustomAgents((xs) => xs.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  }, []);
  /* 自定义智能体持久化（agq.custom.v1）：广场三档创建/白名单编辑 → 工具中心联动可见 */
  useEffect(() => { saveCustomAgents(customAgents); }, [customAgents]);
  const [tasks, setTasks] = useState<TaskRecord[]>(TASKS_BASE);
  const [activeTaskId, setActiveTaskId] = useState<string | null>('task-demo1');
  const [playToken, setPlayToken] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>(NOTIFICATIONS_BASE);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [detailAgentId, setDetailAgentId] = useState<string | null>(null);
  const toastSeq = useRef(1);
  const taskSeq = useRef(100);

  /* ===== 智谱 API 接入状态（localStorage 持久化；旧 glm-4* 配置自动迁移到 glm-5.3） ===== */
  const LS_CFG = 'bjga.api.config';
  const LS_DEMO = 'bjga.demo.mode';
  const migrateModel = (id: string | undefined): string | undefined =>
    id && id.startsWith('glm-4') ? 'glm-5.3' : id;
  const [apiConfig, setApiConfigState] = useState<ApiConfig | null>(() => {
    try {
      const s = localStorage.getItem(LS_CFG);
      if (!s) return null;
      const cfg = JSON.parse(s) as ApiConfig;
      const chatModel = migrateModel(cfg.chatModel);
      return chatModel === cfg.chatModel ? cfg : { ...cfg, chatModel: chatModel ?? 'glm-5.3' };
    } catch {
      return null;
    }
  });
  const [demoMode, setDemoModeState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(LS_DEMO);
      if (saved === '1' || saved === '0') return saved === '1';
      /* 未手动设置过：已配置 API Key 的用户默认真实调用，不再落入模拟模式 */
      try {
        const cfg = JSON.parse(localStorage.getItem(LS_CFG) || 'null') as { apiKey?: string } | null;
        return !(cfg?.apiKey && cfg.apiKey.trim().length > 0);
      } catch {
        return true;
      }
    } catch {
      return true;
    }
  });
  const [apiOpen, setApiOpen] = useState(false);
  const setApiConfig = useCallback((c: ApiConfig | null) => {
    setApiConfigState(c);
    try {
      if (c) localStorage.setItem(LS_CFG, JSON.stringify(c));
      else localStorage.removeItem(LS_CFG);
    } catch {
      /* 忽略存储异常 */
    }
  }, []);
  const setDemoMode = useCallback((v: boolean) => {
    setDemoModeState(v);
    try {
      localStorage.setItem(LS_DEMO, v ? '1' : '0');
    } catch {
      /* 忽略存储异常 */
    }
  }, []);
  const apiReady = !demoMode && !!apiConfig?.apiKey.trim();

  /* ===== 模型角色绑定（localStorage 持久化） ===== */
  const LS_ROLES = 'bjga.model.roles';
  const [roleBindings, setRoleBindings] = useState<Partial<Record<ModelRole, RoleBinding>>>(() => {
    try {
      const s = localStorage.getItem(LS_ROLES);
      if (!s) return {};
      const raw = JSON.parse(s) as Record<string, RoleBinding | undefined>;
      /* 精简为 3 个千问语音角色：丢弃已删除的 file 变体；旧语音 role 键重映射；旧 glm 语音绑定重置 */
      const REMAP: Record<string, ModelRole> = {
        speech_recognition: 'speech_recognition_realtime',
        speech_synthesis: 'speech_synthesis_realtime',
        realtime: 'realtime_voice',
      };
      const VOICE_ROLES = ['speech_recognition_realtime', 'speech_synthesis_realtime', 'realtime_voice'];
      const migrated: Partial<Record<ModelRole, RoleBinding>> = {};
      Object.keys(raw).forEach((k0) => {
        const b = raw[k0];
        if (!b) return;
        if (k0 === 'speech_recognition_file' || k0 === 'speech_synthesis_file') return;
        const k = REMAP[k0] ?? k0;
        if (VOICE_ROLES.includes(k)) {
          if (b.modelId?.startsWith('glm') || b.modelId === 'qwen3-asr-flash' || b.modelId === 'qwen3-tts-instruct-flash') return; /* 重置为预设默认 */
          if (k === 'realtime_voice' && b.modelId === 'qwen3.8-omni-flash-realtime') return; /* 3.8 未开通，重置为 qwen3-omni-flash-realtime */
          migrated[k as ModelRole] = b;
          return;
        }
        if (b.modelId?.startsWith('glm-4')) migrated[k as ModelRole] = { ...b, modelId: 'glm-5.3', displayName: 'glm-5.3' };
        else migrated[k as ModelRole] = b;
      });
      return migrated;
    } catch {
      return {};
    }
  });
  const setRoleBinding = useCallback((role: ModelRole, patch: Partial<RoleBinding>) => {
    setRoleBindings((prev) => {
      const preset = TIANQUAN_MODEL_GROUP.find((p) => p.role === role);
      const base: RoleBinding =
        prev[role] ?? {
          modelId: preset?.defaultModelId ?? '',
          displayName: preset?.displayName ?? '',
          enabled: preset?.defaultEnabled ?? true,
        };
      const next = { ...prev, [role]: { ...base, ...patch } };
      try {
        localStorage.setItem(LS_ROLES, JSON.stringify(next));
      } catch {
        /* 忽略存储异常 */
      }
      return next;
    });
  }, []);

  /** ModelBindingService：业务代码统一通过角色读取模型 */
  const getModelForRole = useCallback(
    (role: ModelRole): { modelId: string; displayName: string; enabled: boolean; lastTest?: RoleBinding['lastTest'] } => {
      const preset = TIANQUAN_MODEL_GROUP.find((p) => p.role === role)!;
      const binding = roleBindings[role];
      const enabled = binding?.enabled ?? preset.defaultEnabled;
      if (role === 'orchestrator' || role === 'agent_default') {
        const modelId = binding?.modelId || apiConfig?.chatModel || SYSTEM_DEFAULT_LLM.modelId;
        const displayName = binding?.displayName || (apiConfig?.chatModel ? apiConfig.chatModel : SYSTEM_DEFAULT_LLM.displayName);
        return { modelId, displayName: displayName + (binding ? '' : '（系统默认）'), enabled, lastTest: binding?.lastTest };
      }
      if (role === 'multimodal') {
        return {
          modelId: binding?.modelId || SYSTEM_DEFAULT_VISION.modelId,
          displayName: (binding?.displayName || SYSTEM_DEFAULT_VISION.displayName) + (binding ? '' : '（系统默认）'),
          enabled,
          lastTest: binding?.lastTest,
        };
      }
      return {
        modelId: binding?.modelId || preset.defaultModelId || '',
        displayName: binding?.displayName || preset.displayName,
        enabled,
        lastTest: binding?.lastTest,
      };
    },
    [roleBindings, apiConfig],
  );

  /* ===== 模型调用日志 ===== */
  const [modelLogs, setModelLogs] = useState<ModelLogEntry[]>([]);
  const logSeq = useRef(1);
  const pushModelLog = useCallback((entry: Omit<ModelLogEntry, 'id' | 'time'>) => {
    setModelLogs((ls) =>
      [
        {
          ...entry,
          id: `L${String(logSeq.current++).padStart(4, '0')}`,
          time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
        },
        ...ls,
      ].slice(0, 60),
    );
  }, []);
  const clearModelLogs = useCallback(() => setModelLogs([]), []);

  const setPage = useCallback((p: PageKey) => setPageState(p), []);

  const toast = useCallback((text: string, type: Toast['type'] = 'success') => {
    const id = toastSeq.current++;
    setToasts((ts) => [...ts, { id, text, type }]);
    window.setTimeout(() => setToasts((ts) => ts.filter((t) => t.id !== id)), 3200);
  }, []);

  const updateAgent = useCallback((id: string, patch: Partial<Agent>) => {
    setAgents((as) => as.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  }, []);

  const publishAgent = useCallback((id: string) => {
    setAgents((as) => as.map((a) => (a.id === id ? { ...a, published: true, status: 'online', lastUsed: '刚刚' } : a)));
  }, []);

  const getAgent = useCallback((id: string) => agents.find((a) => a.id === id), [agents]);

  const addTask = useCallback((t: Omit<TaskRecord, 'id'>) => {
    const id = `task-${++taskSeq.current}`;
    setTasks((ts) => [{ ...t, id }, ...ts]);
    return id;
  }, []);

  const updateTask = useCallback((id: string, patch: Partial<TaskRecord>) => {
    setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, favorite: !t.favorite } : t)));
  }, []);

  const playTask = useCallback((taskId: string) => {
    setActiveTaskId(taskId);
    setPlayToken((n) => n + 1);
    /* 指挥中心页已并入天权助手：任务回放统一走 ?task= 深链 */
    window.location.hash = '#/tianquan?task=' + taskId;
    setPageState('tianquan');
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((ns) => ns.map((n) => ({ ...n, read: true })));
  }, []);

  /* ===== 阿里云百炼 Provider（DashScope Key 仅存本地浏览器；千问语音模型共享） ===== */
  const [dashscopeConfig, setDashscopeConfigState] = useState<import('../llm/qwenRealtime').DashScopeCfg & { lastTest?: { ok: boolean; message: string; time: string } }>(() => {
    try {
      const s = localStorage.getItem('bjga.dashscope.config');
      type RawDs = Partial<import('../llm/qwenRealtime').DashScopeCfg> & { lastTest?: { ok: boolean; message: string; time: string } };
      const raw = s ? (JSON.parse(s) as RawDs) : {};
      return {
        apiKey: raw.apiKey ?? '',
        workspaceId: raw.workspaceId ?? '',
        region: raw.region === 'ap-southeast-1' ? 'ap-southeast-1' : 'cn-beijing',
        enabled: raw.enabled ?? true,
        lastTest: raw.lastTest,
      };
    } catch {
      return { apiKey: '', workspaceId: '', region: 'cn-beijing', enabled: true };
    }
  });
  const setDashscopeConfig = useCallback((c: import('../llm/qwenRealtime').DashScopeCfg & { lastTest?: { ok: boolean; message: string; time: string } }) => {
    setDashscopeConfigState(c);
    try {
      localStorage.setItem('bjga.dashscope.config', JSON.stringify(c));
    } catch {
      /* 忽略存储异常 */
    }
  }, []);

  /** CurrentPageContext：页面/对象/任务感知（跨页面保留） */
  const getPageContext = useCallback(
    () => ({
      currentModule: page,
      currentRoute: `#/${page}`,
      currentAgentId: detailAgentId,
      currentTaskId: activeTaskId,
    }),
    [page, detailAgentId, activeTaskId],
  );

  const value = useMemo<AppCtx>(
    () => ({
      page, setPage, theme, setTheme, agents, updateAgent, publishAgent, getAgent, customAgents, addCustomAgent, patchCustomAgent,
      tasks, addTask, updateTask, toggleFavorite,
      activeTaskId, setActiveTaskId, playToken, playTask,
      notifications, markAllRead, toasts, toast,
      detailAgentId, setDetailAgentId,
      apiConfig, setApiConfig, demoMode, setDemoMode, apiReady, apiOpen, setApiOpen,
      dashscopeConfig, setDashscopeConfig, getPageContext,
      roleBindings, setRoleBinding, getModelForRole, modelLogs, pushModelLog, clearModelLogs,
    }),
    [page, setPage, theme, setTheme, agents, updateAgent, publishAgent, getAgent, customAgents, addCustomAgent, patchCustomAgent, tasks, addTask, updateTask, toggleFavorite, activeTaskId, playToken, playTask, notifications, markAllRead, toasts, toast, detailAgentId, apiConfig, setApiConfig, demoMode, setDemoMode, apiReady, apiOpen, dashscopeConfig, setDashscopeConfig, getPageContext, roleBindings, setRoleBinding, getModelForRole, modelLogs, pushModelLog, clearModelLogs],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
