import { useEffect, useState } from 'react';
import { CircleMarker, MapContainer, Rectangle, TileLayer, useMapEvents } from 'react-leaflet';
import type { LatLngTuple } from 'leaflet';
import { loadGraph, nearestNode, type Graph, type NodeId } from './graph/graph';

/** Forwards map clicks to the parent. */
function ClickHandler({ onClick }: { onClick: (lat: number, lon: number) => void }) {
  useMapEvents({ click: (e) => onClick(e.latlng.lat, e.latlng.lng) });
  return null;
}

/**
 * Minimal shell for stages 1–3: loads the preprocessed graph, shows its size,
 * and snaps a map click to the nearest intersection. Algorithms and the real UI come later.
 */
export default function App() {
  const [graph, setGraph] = useState<Graph | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<NodeId | null>(null);

  useEffect(() => {
    loadGraph(`${import.meta.env.BASE_URL}data/graph.json`)
      .then(setGraph)
      .catch((err: unknown) => setError(String(err)));
  }, []);

  if (error) return <p style={{ padding: 16 }}>Lỗi: {error}</p>;
  if (!graph) return <p style={{ padding: 16 }}>Đang tải dữ liệu bản đồ…</p>;

  const [s, w, n, e] = graph.bbox;
  const bounds: [LatLngTuple, LatLngTuple] = [
    [s, w],
    [n, e],
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <header style={{ padding: '8px 16px' }}>
        <strong>Đồ thị quận Hoàng Mai</strong>: {graph.size.toLocaleString('vi-VN')} node,{' '}
        {graph.targets.length.toLocaleString('vi-VN')} cạnh có hướng.{' '}
        {selected === null
          ? 'Click lên bản đồ để tìm nút giao gần nhất.'
          : `Nút giao gần nhất: #${selected} (${graph.lat[selected].toFixed(6)}, ${graph.lon[selected].toFixed(6)}), ` +
            `${graph.offsets[selected + 1] - graph.offsets[selected]} cạnh đi ra.`}
      </header>
      <MapContainer bounds={bounds} style={{ flex: 1 }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Rectangle bounds={bounds} pathOptions={{ color: '#555', weight: 1, fill: false, dashArray: '4' }} />
        <ClickHandler onClick={(lat, lon) => setSelected(nearestNode(graph, lat, lon))} />
        {selected !== null && (
          <CircleMarker center={[graph.lat[selected], graph.lon[selected]]} radius={7} pathOptions={{ color: '#d00' }} />
        )}
      </MapContainer>
    </div>
  );
}
