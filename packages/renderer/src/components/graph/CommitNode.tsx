import { Handle, Position, type NodeProps } from '@xyflow/react';
import { GitCommit, Star, Tag } from 'lucide-react';
import { cn } from '@workspace/ui/lib/utils';
import { formatRelativeTime, formatSha } from '../../lib/format';
import type { GraphNodeData } from '@workspace/shared';

export interface CommitNodeData extends GraphNodeData, Record<string, unknown> {
  selected?: boolean;
  dropTarget?: 'branch' | 'cherry-pick' | 'merge' | 'reset' | null;
}

export function CommitNode(props: NodeProps) {
  const data = props.data as unknown as CommitNodeData;
  const isHead = data.isHead;

  return (
    <div
      className={cn(
        'react-flow__node-commit',
        isHead && 'is-head',
        data.selected && 'ring-2 ring-primary',
        data.dropTarget === 'cherry-pick' && 'ring-2 ring-emerald-500',
        data.dropTarget === 'merge' && 'ring-2 ring-amber-500',
        data.dropTarget === 'reset' && 'ring-2 ring-rose-500',
      )}
      onDoubleClick={() => {
        // Open commit detail; the host handles this via state
      }}
    >
      <Handle type="target" position={Position.Left} />
      <div className="flex items-start gap-1.5">
        <GitCommit className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 truncate text-[11px] font-medium">
            {data.message}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <span className="font-mono">{formatSha(data.sha)}</span>
            <span>·</span>
            <span className="truncate">{data.authorName}</span>
            <span>·</span>
            <span>{formatRelativeTime(data.timestamp)}</span>
          </div>
          {(data.branches.length > 0 || data.tags.length > 0) && (
            <div className="mt-1 flex flex-wrap items-center gap-1">
              {data.isHead && (
                <span className="inline-flex items-center gap-0.5 rounded bg-primary/15 px-1.5 py-0.5 text-[9px] font-medium text-primary">
                  <Star className="h-2.5 w-2.5" />
                  HEAD
                </span>
              )}
              {data.branches.map((b) => (
                <span
                  key={b}
                  className="inline-flex items-center rounded bg-blue-500/15 px-1.5 py-0.5 text-[9px] font-medium text-blue-600 dark:text-blue-300"
                >
                  {b}
                </span>
              ))}
              {data.tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-medium text-amber-700 dark:text-amber-300"
                >
                  <Tag className="h-2.5 w-2.5" />
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
