import { useMemo } from 'react';

/** Grillige vorm van een hitsplat (zelfde vorm als in de ranged-calculator). */
function blobPath(cx: number, cy: number, radius: number, bumps: number, seed: number): string {
  let s = seed;
  const random = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const n = bumps * 2;
  const points: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const angle = (i / n) * Math.PI * 2;
    const r = radius * (i % 2 ? 0.8 + random() * 0.08 : 1 + random() * 0.07);
    points.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
  }
  const at = (i: number) => points[i % n] as [number, number];
  const mid = (a: [number, number], b: [number, number]) =>
    `${((a[0] + b[0]) / 2).toFixed(1)},${((a[1] + b[1]) / 2).toFixed(1)}`;
  let d = `M${mid(at(0), at(1))}`;
  for (let i = 0; i < n; i++) {
    const q = at(i + 1);
    d += ` Q${q[0].toFixed(1)},${q[1].toFixed(1)} ${mid(q, at(i + 2))}`;
  }
  return `${d}Z`;
}

/** Rode hitsplat met de max hit. */
export function Hitsplat({ value, label = 'max hit' }: { value: number; label?: string }) {
  const blob = useMemo(() => blobPath(100, 100, 82, 9, 7), []);
  const shine = useMemo(() => blobPath(78, 70, 24, 6, 11), []);
  return (
    <svg
      key={value}
      className="splat pop"
      viewBox="0 0 200 200"
      role="img"
      aria-label={`${label}: ${value}`}
    >
      <defs>
        <radialGradient id="splat-gradient" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#ef5a3f" />
          <stop offset=".55" stopColor="#c0281c" />
          <stop offset="1" stopColor="#7a140c" />
        </radialGradient>
      </defs>
      <path d={blob} fill="url(#splat-gradient)" stroke="#2c0703" strokeWidth="5" />
      <path d={shine} fill="#ffb59f" opacity=".45" />
      <text
        x="100"
        y="118"
        textAnchor="middle"
        fontSize="64"
        fontWeight="700"
        fill="#fff"
        stroke="#3a0905"
        strokeWidth="7"
        paintOrder="stroke"
      >
        {value}
      </text>
      <text
        x="100"
        y="150"
        textAnchor="middle"
        fontSize="17"
        fill="#ffe7d8"
        stroke="#3a0905"
        strokeWidth="4"
        paintOrder="stroke"
      >
        {label}
      </text>
    </svg>
  );
}
