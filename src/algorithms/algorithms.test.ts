import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildGraph, type GraphData } from '../graph/graph';
import { ALGORITHMS, runAlgorithm } from './index';
import { astar } from './astar';
import { bfs } from './bfs';
import { dijkstra } from './dijkstra';
import { pathLength } from './types';

/**
 * Small graph:
 *   0 -> 1 -> 3        2 hops, long detour north (~2.2 km)
 *   0 -> 2 -> 4 -> 3   3 hops, straight east (~208 m)
 *   5                  isolated
 * All edges are one-way, so 3 cannot reach 0.
 */
const small: GraphData = {
  bbox: [21.0, 105.0, 21.01, 105.002],
  lat: [21.0, 21.01, 21.0, 21.0, 21.0, 21.005],
  lon: [105.0, 105.001, 105.0007, 105.002, 105.0014, 105.005],
  edges: [0, 1, 1, 3, 0, 2, 2, 4, 4, 3],
};
const g = buildGraph(small);

describe.each([
  ['dijkstra', dijkstra],
  ['astar', astar],
])('%s on a small graph', (_name, search) => {
  it('finds the shortest path in meters', () => {
    const r = search(g, 0, 3);
    expect(r.path).toEqual([0, 2, 4, 3]);
    expect(r.distance).toBeCloseTo(pathLength(g, r.path), 6);
    expect(r.distance).toBeLessThan(250);
  });

  it('returns a single-node path when source equals target', () => {
    const r = search(g, 2, 2);
    expect(r.path).toEqual([2]);
    expect(r.distance).toBe(0);
  });

  it('reports unreachable targets (isolated node, wrong one-way direction)', () => {
    for (const [s, t] of [[0, 5], [3, 0]]) {
      const r = search(g, s, t);
      expect(r.path).toEqual([]);
      expect(r.distance).toBe(Infinity);
    }
  });
});

describe('bfs on a small graph', () => {
  it('finds the path with the fewest edges, not the shortest in meters', () => {
    const r = bfs(g, 0, 3);
    expect(r.path).toEqual([0, 1, 3]);
    expect(r.distance).toBeCloseTo(pathLength(g, [0, 1, 3]), 6);
    expect(r.distance).toBeGreaterThan(dijkstra(g, 0, 3).distance);
  });

  it('reports unreachable targets', () => {
    expect(bfs(g, 0, 5)).toMatchObject({ path: [], distance: Infinity });
  });
});

describe('runAlgorithm', () => {
  it('adds algorithm id and a non-negative time', () => {
    for (const info of ALGORITHMS) {
      const r = runAlgorithm(info, g, 0, 3);
      expect(r.algorithm).toBe(info.id);
      expect(r.timeMs).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('on the real Hoàng Mai graph', () => {
  const data = JSON.parse(readFileSync(resolve('public/data/graph.json'), 'utf8')) as GraphData;
  const graph = buildGraph(data);

  // Deterministic pseudo-random pairs (mulberry32).
  let seed = 12345;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pairs = Array.from({ length: 30 }, () => [
    Math.floor(rand() * graph.size),
    Math.floor(rand() * graph.size),
  ]);

  it('A* matches Dijkstra and expands no more nodes; BFS is never shorter', () => {
    for (const [s, t] of pairs) {
      const d = dijkstra(graph, s, t);
      const a = astar(graph, s, t);
      const b = bfs(graph, s, t);

      expect(a.distance === Infinity).toBe(d.distance === Infinity);
      expect(b.distance === Infinity).toBe(d.distance === Infinity);
      if (d.distance === Infinity) continue;

      expect(a.distance).toBeCloseTo(d.distance, 3);
      expect(d.distance).toBeCloseTo(pathLength(graph, d.path), 3);
      expect(a.visited.length).toBeLessThanOrEqual(d.visited.length);
      expect(b.distance).toBeGreaterThanOrEqual(d.distance - 1e-6);
      for (const r of [d, a, b]) {
        expect(r.path[0]).toBe(s);
        expect(r.path[r.path.length - 1]).toBe(t);
      }
    }
  });
});
