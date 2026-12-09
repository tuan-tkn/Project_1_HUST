import type { Graph, NodeId } from '../graph/graph';

/** Result of one shortest-path search. */
export interface SearchResult {
  /** Nodes from source to target (inclusive). Empty when target is unreachable. */
  path: NodeId[];
  /** Length of `path` in meters (sum of edge weights). Infinity when unreachable. */
  distance: number;
  /** Nodes in the order they were expanded (popped / dequeued), for visualization. */
  visited: NodeId[];
}

export type SearchFn = (graph: Graph, source: NodeId, target: NodeId) => SearchResult;

/** Rebuilds source -> target from a predecessor array (-1 = no predecessor). */
export function reconstructPath(prev: Int32Array, source: NodeId, target: NodeId): NodeId[] {
  if (source !== target && prev[target] === -1) return [];
  const path: NodeId[] = [];
  for (let u = target; u !== -1; u = prev[u]) path.push(u);
  return path.reverse();
}

/** Sum of edge weights along a path (uses the shortest parallel edge between consecutive nodes). */
export function pathLength(graph: Graph, path: NodeId[]): number {
  if (path.length === 0) return Infinity;
  let total = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const u = path[i];
    const v = path[i + 1];
    let best = Infinity;
    for (let e = graph.offsets[u]; e < graph.offsets[u + 1]; e++) {
      if (graph.targets[e] === v && graph.weights[e] < best) best = graph.weights[e];
    }
    total += best;
  }
  return total;
}
