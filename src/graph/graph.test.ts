import { describe, expect, it } from 'vitest';
import { buildGraph, nearestNode, type GraphData } from './graph';
import { haversine } from '../utils/haversine';
import { MinHeap } from '../utils/priorityQueue';

// Three nodes on a line: 0 <-> 1 (two-way), 1 -> 2 (one-way).
const data: GraphData = {
  bbox: [21.0, 105.0, 21.002, 105.0],
  lat: [21.0, 21.001, 21.002],
  lon: [105.0, 105.0, 105.0],
  edges: [0, 1, 1, 0, 1, 2],
};

describe('haversine', () => {
  it('is zero for the same point', () => {
    expect(haversine(21, 105, 21, 105)).toBe(0);
  });

  it('gives about 111.2 km per degree of latitude', () => {
    expect(haversine(21, 105, 22, 105)).toBeCloseTo(111_195, -1);
  });
});

describe('MinHeap', () => {
  it('pops items in priority order', () => {
    const heap = new MinHeap();
    [5, 1, 4, 2, 3].forEach((p) => heap.push(p * 10, p));
    const out: number[] = [];
    while (heap.size > 0) out.push(heap.pop().item);
    expect(out).toEqual([10, 20, 30, 40, 50]);
  });
});

describe('buildGraph', () => {
  const graph = buildGraph(data);

  it('builds CSR adjacency respecting edge direction', () => {
    const neighbors = (u: number) => Array.from(graph.targets.slice(graph.offsets[u], graph.offsets[u + 1]));
    expect(graph.size).toBe(3);
    expect(neighbors(0)).toEqual([1]);
    expect(neighbors(1).sort()).toEqual([0, 2]);
    expect(neighbors(2)).toEqual([]); // one-way 1 -> 2 has no way back
  });

  it('computes edge weights with haversine', () => {
    expect(graph.weights[0]).toBeCloseTo(haversine(21.0, 105.0, 21.001, 105.0), 6);
    expect(graph.weights[0]).toBeGreaterThan(110);
    expect(graph.weights[0]).toBeLessThan(112);
  });
});

describe('nearestNode', () => {
  it('snaps a coordinate to the closest node', () => {
    const graph = buildGraph(data);
    expect(nearestNode(graph, 21.0009, 105.0001)).toBe(1);
    expect(nearestNode(graph, 20.9, 105.0)).toBe(0);
  });
});
