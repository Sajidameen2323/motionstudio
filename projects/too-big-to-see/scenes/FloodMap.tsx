import type { ReactNode } from "react";

/** A map of the way the floods took, on a card. Outlines are simplified by hand from known places. */
export const MAP = { width: 1000, height: 640 };
type Place = readonly [lat: number, lon: number];
const at = ([lat, lon]: Place) => [((lon + 125) / 13.1) * MAP.width, ((49.35 - lat) / 5.35) * MAP.height] as const;
/** A soft line through places. */
const line = (places: readonly Place[], soft = false) => {
  const p = places.map(at);
  const [first = [0, 0] as const] = p;
  if (!soft) return `M ${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ")}`;
  let d = `M ${first[0]} ${first[1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [a = first, b = first, c = first, e = first] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]];
    d += ` C ${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6}, ${c[0] - (e[0] - b[0]) / 6} ${c[1] - (e[1] - b[1]) / 6}, ${c[0]} ${c[1]}`;
  }
  return d;
};

const COAST: Place[] = [[49.5, -123.1], [49, -122.76], [48.45, -122.55], [47.9, -122.25], [47.3, -122.45], [47.1, -122.9], [47.6, -122.65], [48.1, -122.8], [48.15, -123.7], [48.38, -124.72], [47.9, -124.63], [47.3, -124.27], [46.7, -124.05], [46.27, -124.05], [46.2, -123.97], [45.5, -123.97], [44.6, -124.07], [43.8, -124.17]];
const COLUMBIA: Place[] = [[46.25, -124.05], [46.2, -123.4], [46.1, -122.92], [45.66, -122.76], [45.55, -122.2], [45.7, -121.5], [45.62, -121.1], [45.7, -120.5], [45.93, -119.6], [45.95, -119.1]];
const BORDERS: Place[][] = [
  [[49, -122.76], [49, -111.5]], [[46, -118.98], [46, -116.92]], [[49, -117.04], [46.42, -117.04], [46, -116.92], [45.6, -116.5], [45, -116.85], [44.3, -117.2], [43.8, -117.03]],
  [[49, -116.05], [48, -116.05], [47.7, -115.73], [47.45, -115.7], [47, -114.95], [46.65, -114.33], [45.7, -114.55], [45.55, -114.0], [45.0, -113.45], [44.45, -112.9], [44.5, -111.5]],
];
const ICE: Place[] = [[49.6, -121.2], [48.6, -120.8], [48.1, -120.0], [47.72, -119.5], [48.05, -118.6], [48.2, -117.6], [48.5, -116.8], [48.1, -116.25], [48.5, -115.6], [48.5, -114.9], [47.75, -114.15], [48.2, -113.6], [48.8, -113.2], [49.6, -112.2]];
const LAKE: Place[] = [[48.12, -116.1], [47.95, -115.7], [47.6, -115.3], [47.5, -114.8], [47.68, -114.5], [47.6, -114.1], [47.25, -114.0], [47.0, -113.6], [46.85, -113.7], [46.75, -114.0], [46.2, -114.05], [46.25, -114.25], [46.9, -114.35], [47.0, -114.75], [47.25, -114.95], [47.35, -115.1], [47.75, -115.75], [47.95, -116.15]];
const OUT: Place[] = [[48.1, -116.2], [47.78, -116.9], [47.62, -117.5]];
const WAYS: Place[][] = [
  [...OUT, [47.2, -118.0], [46.75, -118.3], [46.35, -118.7], [46.05, -118.95]],
  [...OUT, [47.45, -118.5], [47.25, -119.25], [46.75, -119.3], [46.3, -119.1], [46.05, -118.95]],
  [...OUT, [47.9, -118.4], [47.93, -118.95], [47.6, -119.45], [47.2, -119.75], [46.8, -119.75], [46.4, -119.25], [46.05, -118.95]],
];
const DOWN: Place[] = [[46.05, -118.95], [45.93, -119.6], [45.7, -120.5], [45.62, -121.1], [45.7, -121.5], [45.55, -122.2], [45.62, -122.7], [46.1, -122.92], [46.2, -123.45], [46.25, -124.05], [46.1, -124.9]];

const Name = ({ place, children, size = 27, turn = 0 }: { place: Place; children: ReactNode; size?: number; turn?: number }) => {
  const [x, y] = at(place);
  return <text x={x} y={y} transform={`rotate(${turn} ${x} ${y})`} fontSize={size} textAnchor="middle" fill="#161616" style={{ letterSpacing: "0.04em" }}>{children}</text>;
};

/** `drawn` from 0 to 1: how far the water has come. */
export const FloodMap = ({ drawn, serif }: { drawn: number; serif: string }) => {
  const across = Math.min(1, drawn / 0.62);
  const down = Math.max(0, (drawn - 0.58) / 0.42);
  const way = (d: string, share: number, width: number, key?: number) => share > 0 ? <path key={key} d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - share} stroke="#0c0c0d" strokeWidth={width} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null;
  return (
    <svg viewBox={`0 0 ${MAP.width} ${MAP.height}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} fontFamily={serif}>
      <path d={`${line(ICE)} Z`} fill="#ffffff" opacity={0.8} />
      <path d={line(ICE, true)} fill="none" stroke="#4a4a4a" strokeWidth={3} strokeDasharray="3 9" strokeLinecap="round" />
      <path d={line(COAST)} fill="none" stroke="#2a2a2a" strokeWidth={4} strokeLinejoin="round" />
      <path d={line(COLUMBIA, true)} fill="none" stroke="#666666" strokeWidth={2.5} />
      {BORDERS.map((border, i) => <path key={i} d={line(border)} fill="none" stroke="#777777" strokeWidth={2} strokeDasharray="14 8" />)}
      <path d={`${line(LAKE, true)} Z`} fill="#5b5b5b" stroke="#1c1c1c" strokeWidth={3} />
      {WAYS.map((places, i) => way(line(places, true), across, 13, i))}
      {way(line(DOWN, true), down, 17)}
      <Name place={[48.78, -117.9]} size={30}>ICE</Name>
      <Name place={[46.3, -112.95]}>the lake</Name>
      <Name place={[46.62, -121.6]} size={32}>WASHINGTON</Name>
      <Name place={[44.75, -120.9]} size={32}>OREGON</Name>
      <Name place={[45.1, -115.6]} size={32}>IDAHO</Name>
      <Name place={[45.3, -113.3]} size={32}>MONTANA</Name>
      <text x={24} y={MAP.height - 22} fontSize={22} fontStyle="italic" fill="#333333">Way of the floods, simplified</text>
    </svg>
  );
};
