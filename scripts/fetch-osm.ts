/**
 * Downloads the road network for a bounding box from the Overpass API and writes
 * a compact graph to public/data/graph.json (format: GraphData in src/graph/graph.ts).
 *
 * Usage: npm run fetch-osm
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { GraphData } from '../src/graph/graph';

/** Quận Hoàng Mai, Hà Nội (approximate): [south, west, north, east]. */
const BBOX: [number, number, number, number] = [20.94, 105.82, 21.0, 105.9];

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const OUTPUT = resolve('public/data/graph.json');

/** Roads usable by vehicles. Footways/paths are excluded so one-way rules stay consistent. */
const HIGHWAY_TYPES = [
  'motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link',
  'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'unclassified',
  'residential', 'living_street', 'service',
];

interface OsmNode { type: 'node'; id: number; lat: number; lon: number }
interface OsmWay { type: 'way'; id: number; nodes: number[]; tags?: Record<string, string> }
type OsmElement = OsmNode | OsmWay;

function buildQuery(): string {
  const [s, w, n, e] = BBOX;
  return `
    [out:json][timeout:180];
    way["highway"~"^(${HIGHWAY_TYPES.join('|')})$"]["access"!~"^(private|no)$"](${s},${w},${n},${e});
    (._;>;);
    out body qt;
  `;
}

/** 1 = forward only, -1 = backward only, 0 = two-way. */
function direction(tags: Record<string, string> = {}): 1 | -1 | 0 {
  const oneway = tags.oneway;
  if (oneway === 'yes' || oneway === 'true' || oneway === '1') return 1;
  if (oneway === '-1' || oneway === 'reverse') return -1;
  if (oneway === 'no') return 0;
  if (tags.junction === 'roundabout' || tags.highway === 'motorway') return 1;
  return 0;
}

async function main() {
  console.log(`Fetching OSM roads for bbox ${BBOX.join(', ')} ...`);
  const res = await fetch(OVERPASS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'pathfinding-student-project' },
    body: new URLSearchParams({ data: buildQuery() }),
  });
  if (!res.ok) throw new Error(`Overpass error: HTTP ${res.status} ${await res.text()}`);
  const { elements } = (await res.json()) as { elements: OsmElement[] };

  const coords = new Map<number, [number, number]>();
  for (const el of elements) if (el.type === 'node') coords.set(el.id, [el.lat, el.lon]);

  // Directed edges between OSM node ids.
  const osmEdges: [number, number][] = [];
  for (const el of elements) {
    if (el.type !== 'way') continue;
    const dir = direction(el.tags);
    for (let i = 0; i + 1 < el.nodes.length; i++) {
      const a = el.nodes[i];
      const b = el.nodes[i + 1];
      if (!coords.has(a) || !coords.has(b) || a === b) continue;
      if (dir >= 0) osmEdges.push([a, b]);
      if (dir <= 0) osmEdges.push([b, a]);
    }
  }

  // Keep only the largest weakly connected component so most clicks have a route.
  const parent = new Map<number, number>();
  const find = (x: number): number => {
    let root = x;
    while (parent.get(root)! !== root) root = parent.get(root)!;
    while (x !== root) {
      const next = parent.get(x)!;
      parent.set(x, root);
      x = next;
    }
    return root;
  };
  for (const [a, b] of osmEdges) {
    if (!parent.has(a)) parent.set(a, a);
    if (!parent.has(b)) parent.set(b, b);
    parent.set(find(a), find(b));
  }
  const componentSize = new Map<number, number>();
  for (const id of parent.keys()) {
    const r = find(id);
    componentSize.set(r, (componentSize.get(r) ?? 0) + 1);
  }
  const [largestRoot] = [...componentSize.entries()].sort((x, y) => y[1] - x[1])[0];

  // Re-index kept nodes as 0..n-1.
  const index = new Map<number, number>();
  const data: GraphData = { bbox: BBOX, lat: [], lon: [], edges: [] };
  const idx = (osmId: number) => {
    let i = index.get(osmId);
    if (i === undefined) {
      i = data.lat.length;
      index.set(osmId, i);
      const [lat, lon] = coords.get(osmId)!;
      data.lat.push(Math.round(lat * 1e6) / 1e6);
      data.lon.push(Math.round(lon * 1e6) / 1e6);
    }
    return i;
  };
  const seenEdges = new Set<string>();
  for (const [a, b] of osmEdges) {
    if (find(a) !== largestRoot) continue;
    const key = `${a}>${b}`;
    if (seenEdges.has(key)) continue;
    seenEdges.add(key);
    data.edges.push(idx(a), idx(b));
  }

  await mkdir(dirname(OUTPUT), { recursive: true });
  const json = JSON.stringify(data);
  await writeFile(OUTPUT, json);
  console.log(
    `Wrote ${OUTPUT}: ${data.lat.length} nodes, ${data.edges.length / 2} directed edges, ` +
      `${(json.length / 1024 / 1024).toFixed(2)} MB`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
