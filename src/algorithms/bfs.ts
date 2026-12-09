import type { Graph, NodeId } from '../graph/graph';
import { pathLength, reconstructPath, type SearchResult } from './types';

/**
 * Breadth-first search: ignores edge lengths and finds the path with the fewest
 * road segments. Included as a baseline to show why weights matter; its
 * `distance` (in meters) is usually longer than the true shortest path.
 */
export function bfs(graph: Graph, source: NodeId, target: NodeId): SearchResult {
  const prev = new Int32Array(graph.size).fill(-1);
  const seen = new Uint8Array(graph.size);
  const queue = new Uint32Array(graph.size);
  const visited: NodeId[] = [];
  let head = 0;
  let tail = 0;

  seen[source] = 1;
  queue[tail++] = source;

  while (head < tail) {
    const u = queue[head++];
    visited.push(u);
    if (u === target) break;

    for (let e = graph.offsets[u]; e < graph.offsets[u + 1]; e++) {
      const v = graph.targets[e];
      if (seen[v]) continue;
      seen[v] = 1;
      prev[v] = u;
      queue[tail++] = v;
    }
  }

  const path = reconstructPath(prev, source, target);
  return { path, distance: pathLength(graph, path), visited };
}
