import type { ModelRole } from '../types';

/**
 * 天权助手模型组预设（Provider: 智谱AI zhipu）
 * —— 提前定义模型与角色，用户只负责在模型与工具中心配置一次 API Key。
 * defaultModelId 为 null 表示继承系统默认（演示环境为 GLM-5.3 / GLM-5.3V）。
 */
export interface ModelPresetDef {
  role: ModelRole;
  displayName: string;
  defaultModelId: string | null;
  ability: string;
  bindTarget: string;
  defaultEnabled: boolean;
  note?: string;
  /** 语音层已切换为阿里云百炼（千问）；LLM 层仍为智谱 */
  provider?: 'zhipu' | 'dashscope';
}

export const TIANQUAN_MODEL_GROUP: ModelPresetDef[] = [
  {
    role: 'speech_recognition_realtime',
    displayName: 'Qwen3-ASR-Flash-Realtime',
    defaultModelId: 'qwen3-asr-flash-realtime',
    ability: '实时语音识别',
    bindTarget: '天权助手 · 标准语音输入',
    defaultEnabled: true,
    provider: 'dashscope',
    note: '负责"听" · WebSocket Realtime · PCM 16kHz',
  },
  {
    role: 'speech_synthesis_realtime',
    displayName: 'Qwen3-TTS-Instruct-Flash-Realtime',
    defaultModelId: 'qwen3-tts-instruct-flash-realtime',
    ability: '实时语音合成',
    bindTarget: '天权助手 · 标准语音播报',
    defaultEnabled: true,
    provider: 'dashscope',
    note: '负责"说" · WebSocket · pcm 24000Hz',
  },
  {
    role: 'orchestrator',
    displayName: '天权主控大模型',
    defaultModelId: null,
    ability: 'LLM · 任务理解 / 拆解 / 调度',
    bindTarget: '公安总控 Agent',
    defaultEnabled: true,
    note: '默认绑定系统主模型，可在模型与工具中心更换',
  },
  {
    role: 'agent_default',
    displayName: 'Agent 默认推理模型',
    defaultModelId: null,
    ability: 'LLM · 专业 Agent 推理',
    bindTarget: 'N 个专业 Agent',
    defaultEnabled: true,
    note: '继承系统主模型，单个 Agent 可单独覆盖',
  },
  {
    role: 'multimodal',
    displayName: 'GLM 多模态模型',
    defaultModelId: null,
    ability: 'Multimodal · 图 / 视频 / 文档',
    bindTarget: '多模态 Agent / 视频 Agent',
    defaultEnabled: true,
    note: '默认绑定系统多模态模型（GLM-5.3V）',
  },
  {
    role: 'realtime_voice',
    displayName: 'Qwen3-Omni-Flash-Realtime',
    defaultModelId: 'qwen3-omni-flash-realtime',
    ability: '实时语音交互 · VAD/打断/Function Calling/系统控制',
    bindTarget: '天权 Global Agent',
    defaultEnabled: true,
    provider: 'dashscope',
    note: 'Workspace Realtime WebSocket（WebRTC 预留）；未配置时全局球走演示模式',
  },
];

/** 系统默认模型（GLM-5.3 主力 / GLM-5.3-Flash 高速） */
export const SYSTEM_DEFAULT_LLM = { modelId: 'glm-5.3', displayName: 'GLM-5.3' };
export const SYSTEM_FAST_LLM = { modelId: 'glm-5.3-flash', displayName: 'GLM-5.3-Flash' };
export const SYSTEM_DEFAULT_VISION = { modelId: 'glm-5.3v', displayName: 'GLM-5.3V' };
