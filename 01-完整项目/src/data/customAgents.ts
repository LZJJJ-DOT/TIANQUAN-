import { Bot } from 'lucide-react';
import type { Agent } from '../types';

/* ═══ 自定义智能体共享存储（广场创建 → 工具中心「装配智能体」联动）═══
 * 与案件卷宗（mm.folders.v1）同范式：广场写入，工具中心读取。
 * icon 是组件无法序列化——存时剥离，读时统一还原为 Bot。 */

const LS_KEY = 'agq.custom.v1';

export function loadCustomAgents(): Agent[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const v = JSON.parse(raw);
      if (Array.isArray(v)) return v.map((a) => ({ ...a, icon: Bot }) as Agent);
    }
  } catch { /* 损坏则回退空 */ }
  return [];
}

export function saveCustomAgents(as: Agent[]): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(as.map(({ icon: _icon, ...rest }) => rest)));
  } catch { /* 忽略配额 */ }
}
