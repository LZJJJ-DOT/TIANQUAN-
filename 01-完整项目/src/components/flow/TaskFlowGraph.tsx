import { useMemo } from 'react';
import { ReactFlow, Background, BackgroundVariant, Controls, type Edge, type Node, type NodeProps } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { User, Bot, Workflow, FileText, UserCheck, ShieldCheck } from 'lucide-react';
import type { FlowNodeDef, FlowNodeStatus } from '../../types';

type NodeData = {
  label: string;
  sub?: string;
  kind?: string;
  status: FlowNodeStatus;
};

const STATUS_CLS: Record<FlowNodeStatus, { border: string; badge: string; text: string; label: string }> = {
  waiting: { border: 'border-slate-200 bg-white', badge: 'bg-slate-100 text-slate-400', text: 'text-slate-500', label: '等待' },
  running: { border: 'border-primary-500 bg-primary-50/60', badge: 'bg-primary-600 text-white', text: 'text-primary-700', label: '执行中' },
  done: { border: 'border-emerald-400 bg-emerald-50/60', badge: 'bg-emerald-500 text-white', text: 'text-emerald-700', label: '完成' },
  confirm: { border: 'border-amber-400 bg-amber-50/70', badge: 'bg-amber-500 text-white', text: 'text-amber-700', label: '待确认' },
  error: { border: 'border-red-400 bg-red-50/60', badge: 'bg-red-500 text-white', text: 'text-red-600', label: '异常' },
};

function FlowNodeCard({ data }: NodeProps) {
  const d = data as unknown as NodeData;
  const s = STATUS_CLS[d.status] ?? STATUS_CLS.waiting;
  const Icon =
    d.kind === 'user' ? User : d.kind === 'phase' ? Workflow : d.kind === 'report' ? FileText : d.kind === 'confirm' ? UserCheck : d.kind === 'master' ? ShieldCheck : Bot;
  return (
    <div className={`w-[148px] rounded-xl border-2 px-2.5 py-2 shadow-sm transition-colors ${s.border} ${d.status === 'running' ? 'animate-pulse-ring' : ''}`}>
      <div className="flex items-center gap-1.5">
        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${s.badge}`}>
          <Icon size={11} />
        </span>
        <span className={`truncate text-[11px] font-semibold ${s.text}`}>{d.label}</span>
      </div>
      <div className="mt-1 flex items-center justify-between">
        <span className="truncate text-[9.5px] text-slate-400">{d.sub ?? ''}</span>
        <span className={`shrink-0 rounded-full px-1.5 py-px text-[9px] font-medium ${s.badge}`}>{s.label}</span>
      </div>
    </div>
  );
}

const nodeTypes = { card: FlowNodeCard };

export default function TaskFlowGraph({
  nodes: nodeDefs,
  edges: edgeDefs,
  statuses,
}: {
  nodes: FlowNodeDef[];
  edges: { source: string; target: string }[];
  statuses: Record<string, FlowNodeStatus>;
}) {
  const nodes: Node[] = useMemo(
    () =>
      nodeDefs.map((n) => ({
        id: n.id,
        type: 'card',
        position: { x: n.x, y: n.y },
        data: { label: n.label, sub: n.sub, kind: n.kind, status: statuses[n.id] ?? 'waiting' } as unknown as Record<string, unknown>,
        draggable: false,
      })),
    [nodeDefs, statuses],
  );

  const edges: Edge[] = useMemo(
    () =>
      edgeDefs.map((e, i) => {
        const srcDone = statuses[e.source] === 'done';
        const tgt = statuses[e.target] ?? 'waiting';
        const cls = srcDone && tgt === 'running' ? 'active' : srcDone && (tgt === 'done' || tgt === 'confirm') ? 'done' : '';
        return { id: `e${i}`, source: e.source, target: e.target, className: cls, animated: cls === 'active' };
      }),
    [edgeDefs, statuses],
  );

  return (
    <div className="h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.18 }}
        minZoom={0.35}
        maxZoom={1.4}
        proOptions={{ hideAttribution: true }}
        nodesConnectable={false}
        elementsSelectable={false}
      >
        <Background variant={BackgroundVariant.Dots} gap={14} size={1} color="#CBD5E1" />
        <Controls showInteractive={false} className="!bottom-2 !left-2 !scale-90" />
      </ReactFlow>
    </div>
  );
}
