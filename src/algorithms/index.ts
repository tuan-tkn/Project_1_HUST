import type { Graph, NodeId } from '../graph/graph';
import { astar } from './astar';
import { bfs } from './bfs';
import { dijkstra } from './dijkstra';
import type { SearchFn, SearchResult } from './types';

export type { SearchFn, SearchResult } from './types';

export type AlgorithmId = 'dijkstra' | 'astar' | 'bfs';

export interface AlgorithmInfo {
  id: AlgorithmId;
  name: string;
  /** Display color for the path / legend swatch. */
  color: string;
  /** Whether the result is guaranteed to be the shortest path in meters. */
  optimal: boolean;
  run: SearchFn;
}

export const ALGORITHMS: AlgorithmInfo[] = [
  { id: 'dijkstra', name: 'Dijkstra', color: '#2563eb', optimal: true, run: dijkstra },
  { id: 'astar', name: 'A*', color: '#16a34a', optimal: true, run: astar },
  { id: 'bfs', name: 'BFS', color: '#ea580c', optimal: false, run: bfs },
];

export interface TimedResult extends SearchResult {
  algorithm: AlgorithmId;
  timeMs: number;
}

/** Runs one algorithm and measures its wall-clock time. */
export function runAlgorithm(info: AlgorithmInfo, graph: Graph, source: NodeId, target: NodeId): TimedResult {
  const start = performance.now();
  const result = info.run(graph, source, target);
  const timeMs = performance.now() - start;
  return { ...result, algorithm: info.id, timeMs };
}
