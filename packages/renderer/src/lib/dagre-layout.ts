/**
 * Compute xy positions for a commit DAG using dagre.
 *
 * Returns nodes/edges annotated with `position: { x, y }`. Edges are
 * returned with optional `points` arrays for routing.
 */
import dagre from 'dagre';
import type { GraphData, GraphNodeData, GraphEdgeData } from '@workspace/shared';

const DEFAULT_NODE_WIDTH = 220;
const DEFAULT_NODE_HEIGHT = 80;
const DEFAULT_RANK_SEP = 80;
const DEFAULT_NODE_SEP = 24;

export interface PositionedNode {
  id: string;
  data: GraphNodeData;
  position: { x: number; y: number };
  width: number;
  height: number;
}

export interface PositionedEdge {
  id: string;
  source: string;
  target: string;
  data: GraphEdgeData;
  points: Array<{ x: number; y: number }>;
}

export interface LayoutResult {
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  width: number;
  height: number;
}

export interface LayoutOptions {
  direction?: 'LR' | 'TB';
  rankSep?: number;
  nodeSep?: number;
  nodeWidth?: number;
  nodeHeight?: number;
}

export function layout(data: GraphData, opts: LayoutOptions = {}): LayoutResult {
  const direction = opts.direction ?? 'LR';
  const rankSep = opts.rankSep ?? DEFAULT_RANK_SEP;
  const nodeSep = opts.nodeSep ?? DEFAULT_NODE_SEP;
  const nodeWidth = opts.nodeWidth ?? DEFAULT_NODE_WIDTH;
  const nodeHeight = opts.nodeHeight ?? DEFAULT_NODE_HEIGHT;

  const g = new dagre.graphlib.Graph({ directed: true });
  g.setGraph({ rankdir: direction, ranksep: rankSep, nodesep: nodeSep, marginx: 20, marginy: 20 });
  g.setDefaultEdgeLabel(() => ({}));

  for (const n of data.nodes) {
    g.setNode(n.sha, { width: nodeWidth, height: nodeHeight });
  }
  for (const e of data.edges) {
    g.setEdge(e.source, e.target);
  }

  dagre.layout(g);

  const positioned: PositionedNode[] = data.nodes.map((n) => {
    const node = g.node(n.sha);
    return {
      id: n.sha,
      data: n,
      position: {
        x: node.x - nodeWidth / 2,
        y: node.y - nodeHeight / 2,
      },
      width: nodeWidth,
      height: nodeHeight,
    };
  });

  const edges: PositionedEdge[] = data.edges.map((e, i) => {
    const edge = g.edge(e.source, e.target);
    return {
      id: `${e.source}->${e.target}:${i}`,
      source: e.source,
      target: e.target,
      data: e,
      points: edge?.points ?? [],
    };
  });

  // Compute bounds
  const graph = g.graph();
  const width = graph.width ?? 0;
  const height = graph.height ?? 0;

  return { nodes: positioned, edges, width, height };
}
