import type { Graph, NodeId } from '../graph/graph';
import { MinHeap } from '../utils/priorityQueue';
import { reconstructPath, type SearchResult } from './types';

/** Dijkstra with a binary heap and lazy deletion. Stops as soon as the target is settled. */
export function dijkstra(graph: Graph, source: NodeId, target: NodeId): SearchResult {
  const dist = new Float64Array(graph.size).fill(Infinity);
  const prev = new Int32Array(graph.size).fill(-1);
  const settled = new Uint8Array(graph.size);
  const visited: NodeId[] = [];
  const heap = new MinHeap();

  dist[source] = 0;
  heap.push(source, 0);

  while (heap.size > 0) {
    const { item: u } = heap.pop();
    if (settled[u]) continue; // stale heap entry
    settled[u] = 1;
    visited.push(u);
    if (u === target) break;

    for (let e = graph.offsets[u]; e < graph.offsets[u + 1]; e++) {
      const v = graph.targets[e];
      const nd = dist[u] + graph.weights[e];
      if (nd < dist[v]) {
        dist[v] = nd;
        prev[v] = u;
        heap.push(v, nd);
      }
    }
  }

  const path = reconstructPath(prev, source, target);
  return { path, distance: path.length ? dist[target] : Infinity, visited };
}
