import { useMemo, useState, useCallback } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
  type NodeMouseHandler,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { CommitNode, type CommitNodeData } from './CommitNode';
import { useGitQuery, useInvalidate } from '../../lib/query';
import { layout, type LayoutResult, type PositionedNode } from '../../lib/dagre-layout';
import { useHost } from '../../host/HostProvider';
import type { GraphData } from '@workspace/shared';
import type { GraphNodeData } from '@workspace/shared';

const nodeTypes = { commit: CommitNode };

export interface CommitGraphProps {
  repoId: string;
  /** When true, drag-to-reorder is enabled for interactive rebase. */
  rebaseMode?: boolean;
  /** Max commits to show */
  maxCommits?: number;
}

export function CommitGraph({ repoId, rebaseMode = false, maxCommits = 200 }: CommitGraphProps) {
  return (
    <ReactFlowProvider>
      <CommitGraphInner repoId={repoId} rebaseMode={rebaseMode} maxCommits={maxCommits} />
    </ReactFlowProvider>
  );
}

function CommitGraphInner({ repoId, rebaseMode, maxCommits }: CommitGraphProps) {
  const host = useHost();
  const invalidate = useInvalidate();
  const { data, isLoading } = useGitQuery<GraphData>(
    'graph:build',
    { repoId, maxCommits },
    { refetchInterval: 15000 },
  );

  const [selectedSha, setSelectedSha] = useState<string | null>(null);

  const layoutResult: LayoutResult | null = useMemo(() => {
    if (!data) return null;
    return layout(
      { nodes: data.nodes, edges: data.edges, head: data.head },
      { direction: 'LR', rankSep: 100, nodeSep: 20 },
    );
  }, [data]);

  const rfNodes: Node<CommitNodeData>[] = useMemo(
    () =>
      layoutResult?.nodes.map((n: PositionedNode) => ({
        id: n.id,
        type: 'commit',
        position: n.position,
        data: { ...n.data, selected: n.id === selectedSha },
        draggable: rebaseMode,
      })) ?? [],
    [layoutResult, selectedSha, rebaseMode],
  );

  const rfEdges: Edge[] = useMemo(
    () =>
      layoutResult?.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        type: 'smoothstep',
        animated: false,
      })) ?? [],
    [layoutResult],
  );

  const handleNodeClick: NodeMouseHandler = useCallback(
    (_event, node) => {
      setSelectedSha(node.id);
    },
    [],
  );

  const handleNodeContextMenu: NodeMouseHandler = useCallback(
    (event, node) => {
      event.preventDefault();
      void host.confirm({
        title: 'Commit actions',
        body: `Actions for ${node.id.slice(0, 7)}`,
      });
    },
    [host],
  );

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Loading graph…
      </div>
    );
  }

  if (!data || data.nodes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        No commits yet. Make your first commit to see the graph.
      </div>
    );
  }

  return (
    <ReactFlow
      nodes={rfNodes}
      edges={rfEdges}
      nodeTypes={nodeTypes}
      onNodeClick={handleNodeClick}
      onNodeContextMenu={handleNodeContextMenu}
      fitView
      fitViewOptions={{ padding: 0.2 }}
      minZoom={0.1}
      maxZoom={2}
      proOptions={{ hideAttribution: true }}
    >
      <Background gap={16} size={1} />
      <Controls showInteractive={false} />
      <MiniMap pannable zoomable className="!bg-background !border" />
      {rebaseMode && (
        <div className="absolute right-4 top-4 rounded-md border bg-background/80 px-3 py-1.5 text-xs backdrop-blur">
          <span className="font-medium">Rebase mode</span> — drag commits to reorder
        </div>
      )}
    </ReactFlow>
  );
}
