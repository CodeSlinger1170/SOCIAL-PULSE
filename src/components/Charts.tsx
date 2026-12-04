/** Minimal dependency-free SVG line chart. Null values break the line. */
export function LineChart({
  points,
  label,
  height = 160,
}: {
  points: { x: number; y: number | null }[];
  label: string;
  height?: number;
}) {
  const valid = points.filter((p): p is { x: number; y: number } => p.y !== null);
  if (valid.length < 2) {
    return <p className="text-sm text-slate-500">Not enough data yet. Check back after a few syncs.</p>;
  }
  const width = 640;
  const pad = 8;
  const xs = valid.map((p) => p.x);
  const ys = valid.map((p) => p.y);
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  const yMin = Math.min(...ys), yMax = Math.max(...ys);
  const sx = (x: number) => (xMax === xMin ? width / 2 : pad + ((x - xMin) / (xMax - xMin)) * (width - pad * 2));
  const sy = (y: number) =>
    yMax === yMin ? height / 2 : height - pad - ((y - yMin) / (yMax - yMin)) * (height - pad * 2);
  const d = valid.map((p, i) => `${i === 0 ? "M" : "L"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(" ");
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${width} ${height}`} className="h-40 w-full">
      <path d={d} fill="none" stroke="currentColor" strokeWidth={2} className="text-sky-600" />
    </svg>
  );
}
