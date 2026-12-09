import type { Graph, NodeId } from '../graph/graph';
import { haversine } from '../utils/haversine';
import { MinHeap } from '../utils/priorityQueue';
import { reconstructPath, type SearchResult } from './types';

/**
 * A* with straight-line (haversine) distance to the target as heuristic.
 * Edge weights are haversine lengths too, so the heuristic is consistent and
 * a node never needs to be re-expanded once closed.
 */
export function astar(graph: Graph, source: NodeId, target: NodeId): SearchResult {
  const g = new Float64Array(graph.size).fill(Infinity);
  const prev = new Int32Array(graph.size).fill(-1);
  const closed = new Uint8Array(graph.size);
  const visited: NodeId[] = [];
  const heap = new MinHeap();
  const tLat = graph.lat[target];
  const tLon = graph.lon[target];
  const h = (u: NodeId) => haversine(graph.lat[u], graph.lon[u], tLat, tLon);

  g[source] = 0;
  heap.push(source, h(source));

  while (heap.size > 0) {
    const { item: u } = heap.pop();
    if (closed[u]) continue; // stale heap entry
    closed[u] = 1;
    visited.push(u);
    if (u === target) break;

    for (let e = graph.offsets[u]; e < graph.offsets[u + 1]; e++) {
      const v = graph.targets[e];
      if (closed[v]) continue;
      const ng = g[u] + graph.weights[e];
      if (ng < g[v]) {
        g[v] = ng;
        prev[v] = u;
        heap.push(v, ng + h(v));
      }
    }
  }

  const path = reconstructPath(prev, source, target);
  return { path, distance: path.length ? g[target] : Infinity, visited };
}
