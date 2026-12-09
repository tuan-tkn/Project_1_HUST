import { haversine } from '../utils/haversine';

export type NodeId = number;

/** On-disk format of public/data/graph.json (produced by scripts/fetch-osm.ts). */
export interface GraphData {
  /** [south, west, north, east] */
  bbox: [number, number, number, number];
  lat: number[];
  lon: number[];
  /** Flat list of directed edges: [from0, to0, from1, to1, ...]. Two-way roads appear in both directions. */
  edges: number[];
}

/** In-memory graph in CSR (compressed adjacency) form. Node ids are array indices. */
export interface Graph {
  size: number;
  bbox: [number, number, number, number];
  lat: Float64Array;
  lon: Float64Array;
  /** Neighbors of u are targets[offsets[u] .. offsets[u+1]). */
  offsets: Uint32Array;
  targets: Uint32Array;
  /** Edge length in meters (haversine). */
  weights: Float64Array;
}

export function buildGraph(data: GraphData): Graph {
  const size = data.lat.length;
  const edgeCount = data.edges.length / 2;
  const lat = Float64Array.from(data.lat);
  const lon = Float64Array.from(data.lon);

  const offsets = new Uint32Array(size + 1);
  for (let e = 0; e < edgeCount; e++) offsets[data.edges[2 * e] + 1]++;
  for (let u = 0; u < size; u++) offsets[u + 1] += offsets[u];

  const targets = new Uint32Array(edgeCount);
  const weights = new Float64Array(edgeCount);
  const cursor = offsets.slice(0, size);
  for (let e = 0; e < edgeCount; e++) {
    const from = data.edges[2 * e];
    const to = data.edges[2 * e + 1];
    const slot = cursor[from]++;
    targets[slot] = to;
    weights[slot] = haversine(lat[from], lon[from], lat[to], lon[to]);
  }

  return { size, bbox: data.bbox, lat, lon, offsets, targets, weights };
}

/** Closest node to a clicked coordinate (linear scan; fine for a district-sized graph). */
export function nearestNode(graph: Graph, lat: number, lon: number): NodeId {
  let best = -1;
  let bestDist = Infinity;
  for (let u = 0; u < graph.size; u++) {
    const d = haversine(lat, lon, graph.lat[u], graph.lon[u]);
    if (d < bestDist) {
      bestDist = d;
      best = u;
    }
  }
  return best;
}

export async function loadGraph(url: string): Promise<Graph> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Không tải được ${url} (HTTP ${res.status})`);
  return buildGraph((await res.json()) as GraphData);
}
