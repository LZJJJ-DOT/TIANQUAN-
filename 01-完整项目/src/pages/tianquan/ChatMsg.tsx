import { useState } from 'react';
import type { ShowMsg } from './useAssistantShow';
import { agentMeta } from './useAssistantShow';
import { CardBlock, type ProjectArtifact } from './cards';

interface Props {
  msg: ShowMsg;
  onConfirm: (ok: boolean, reason?: string) => void;
  onAction: (label: string, art?: ProjectArtifact) => void;
  onDemoMaterial: () => void;
}

const SYS_ICON: Record<string, string> = { join: '→', leave: '←', info: 'ℹ', done: '✓', warn: '!' };

/** 单条消息：用户（右）/ 系统行（中）/ 主控与子 agent 气泡 + 卡片族 */
export default function ChatMsg({ msg, onConfirm, onAction, onDemoMaterial }: Props) {
  /* 驳回理由内联输入（本条消息局部状态：点「驳回并说明原因」展开 textarea） */
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  if (msg.from === 'system') {
    return (
      <div className="tqa-sysmsg">
        {msg.systemIcon ? `${SYS_ICON[msg.systemIcon] ?? ''} ` : ''}
        <b>{(msg.text ?? '').replace(' 已加入群聊', ' 已加入群聊')}</b>
      </div>
    );
  }

  if (msg.from === 'user') {
    return (
      <div className="tqa-msg user">
        <div className="ma">张</div>
        <div className="mb">
          <span className="badge">{msg.badge ?? '🎤'}</span>
          {msg.text}
          {msg.dossier && (
            <div className="tqa-dossier">
              <span className="ic">🗂</span>
              <div className="bd">
                <b>{msg.dossier.name}</b>
                <i>{msg.dossier.caseNo}</i>
                <em>{msg.dossier.summary}</em>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const meta = agentMeta(msg.agentId);
  const isMaster = msg.agentId === 'master';
  const confirmCard = msg.cards?.find((c) => c.kind === 'confirm');
  const otherCards = msg.cards?.filter((c) => c.kind !== 'confirm') ?? [];

  return (
    <div className="tqa-msg">
      <div className="ma" style={isMaster ? undefined : { background: `${meta.color}22`, color: meta.color }}>
        {meta.ava}
      </div>
      <div className="mb">
        <div className="who" style={{ color: meta.color }}>{meta.label}</div>
        {msg.text}
        {msg.materialAsk && (
          <div className="tqa-tagrow">
            <span onClick={onDemoMaterial}>▸ 使用演示材料开始分析</span>
          </div>
        )}
        {otherCards.map((c, i) => <CardBlock key={i} card={c} onAction={onAction} />)}
        {confirmCard && confirmCard.kind === 'confirm' && (
          <>
            <div style={{ fontSize: 12.5, marginTop: 4 }}>{confirmCard.text}</div>
            {confirmCard.note && <div className="tqa-confirm-note">{confirmCard.note}</div>}
            {!msg.confirmState && !rejecting && (
              <div className="tqa-asks">
                <button className="tqa-abtn ok" onClick={() => onConfirm(true)}>确认通过，任务继续</button>
                <button className="tqa-abtn ghost" onClick={() => setRejecting(true)}>驳回并说明原因</button>
              </div>
            )}
            {!msg.confirmState && rejecting && (
              <div className="tqa-reject">
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="请填写驳回原因（必填 · 计入评测真值层，指导修正方向）"
                  rows={2}
                  autoFocus
                />
                <div className="tqa-asks">
                  <button className="tqa-abtn ghost" onClick={() => setRejecting(false)}>取消</button>
                  <button className="tqa-abtn no" disabled={!reason.trim()} onClick={() => onConfirm(false, reason.trim())}>提交驳回</button>
                </div>
              </div>
            )}
            {msg.confirmState && (
              <div className="tqa-confirm-note">
                {msg.confirmState === 'ok'
                  ? '✓ 确认通过 · 已计入评测真值层（真值 +1），轨迹沉淀为黄金样本'
                  : `✓ 已驳回 · 原因：${reason || '（未填写）'} · 已计入评测真值层`}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
