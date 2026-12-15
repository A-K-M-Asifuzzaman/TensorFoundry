import type { LabText } from "./text";

type Points = readonly { readonly step: number; readonly x: number; readonly y: number }[];

const SIZE = 320;
const line = (points: Points, sx: (v: number) => number, sy: (v: number) => number) =>
  points.map(({ x, y }) => `${sx(x).toFixed(2)},${sy(y).toFixed(2)}`).join(" ");

/** The positions in the plane. The picture keeps its scale while a run goes on. */
export function PathChart({
  points,
  step,
  label,
  text,
}: {
  points: Points;
  step: number;
  label: string;
  text: LabText;
}) {
  const start = points[0];
  const half = Math.min(
    12,
    Math.max(2, 1.2 * Math.abs(start?.x ?? 0), 1.2 * Math.abs(start?.y ?? 0)),
  );
  // Far outside, a coordinate would overflow the drawing. The line may end just beyond the edge.
  const inside = (v: number) => Math.max(-3 * half, Math.min(3 * half, v));
  const sx = (v: number) => ((inside(v) + half) / (2 * half)) * SIZE;
  const sy = (v: number) => SIZE - sx(v);
  const outside = points.filter((p) => Math.abs(p.x) > half || Math.abs(p.y) > half).length;
  const now = points[step];
  return (
    <>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} role="img" aria-label={label}>
        <path
          d={`M0 ${SIZE / 2}H${SIZE}M${SIZE / 2} 0V${SIZE}`}
          stroke="currentColor"
          strokeOpacity="0.3"
        />
        <text x={SIZE - 4} y={SIZE / 2 - 4} textAnchor="end" fontSize="12" fill="currentColor">
          x = {half.toPrecision(3)}
        </text>
        <text x={SIZE / 2 + 4} y="12" fontSize="12" fill="currentColor">
          y = {half.toPrecision(3)}
        </text>
        <polyline points={line(points, sx, sy)} fill="none" stroke="currentColor" />
        {now && <circle cx={sx(now.x)} cy={sy(now.y)} r="5" fill="currentColor" />}
      </svg>
      {outside > 0 && <p>{text.outside(outside)}</p>}
    </>
  );
}

export function LossChart({
  points,
  step,
  label,
}: {
  points: Points;
  step: number;
  label: string;
}) {
  const losses = points.map((p) => p.y);
  const low = Math.min(0, ...losses);
  const high = Math.max(low, ...losses);
  // Divided first, so that a range of 1e308 does not overflow.
  const scale = Math.max(-low, high, Number.MIN_VALUE);
  const height = high / scale - low / scale || 1;
  const last = Math.max(1, points.length - 1);
  const sx = (v: number) => 4 + (v / last) * (SIZE - 8);
  const sy = (v: number) => SIZE - 20 - ((v / scale - low / scale) / height) * (SIZE - 40);
  const now = points[step];
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} role="img" aria-label={label}>
      <text x="4" y="12" fontSize="12" fill="currentColor">
        {high.toPrecision(4)}
      </text>
      <text x="4" y={SIZE - 4} fontSize="12" fill="currentColor">
        {low.toPrecision(4)}
      </text>
      <polyline points={line(points, sx, sy)} fill="none" stroke="currentColor" />
      {now && <circle cx={sx(now.x)} cy={sy(now.y)} r="5" fill="currentColor" />}
    </svg>
  );
}
