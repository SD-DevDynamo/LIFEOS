import { cn } from "@/lib/utils";

export type Ring = {
  label: string;
  /** 0..1, or null when nothing is logged yet. */
  value: number | null;
  /** Stroke colour class, e.g. "stroke-health". */
  stroke: string;
  /** Text shown in the legend, e.g. "1,250 / 2,000 ml". */
  detail: string;
  /** Dot colour class for the legend, e.g. "bg-health". */
  dot: string;
};

/** Concentric progress rings. The legend always states each value in words. */
export function ConcentricRings({
  rings,
  size = 168,
}: {
  rings: Ring[];
  size?: number;
}) {
  const stroke = size < 140 ? 10 : 13;
  const gap = size < 140 ? 3 : 4;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:gap-6">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90 shrink-0"
        aria-hidden
      >
        {rings.map((r, i) => {
          const radius = size / 2 - stroke / 2 - i * (stroke + gap);
          const c = 2 * Math.PI * radius;
          const pct = Math.min(1, Math.max(0, r.value ?? 0));
          return (
            <g key={r.label}>
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                strokeWidth={stroke}
                className={cn(r.stroke, "opacity-15")}
              />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={c * (1 - pct)}
                className={cn(
                  r.stroke,
                  "transition-[stroke-dashoffset] duration-700 ease-out",
                )}
                style={{ opacity: pct === 0 ? 0 : 1 }}
              />
            </g>
          );
        })}
      </svg>
      <ul className="space-y-1.5 text-sm">
        {rings.map((r) => (
          <li key={r.label} className="flex items-center gap-2.5">
            <span
              className={cn("size-2.5 shrink-0 rounded-full", r.dot)}
              aria-hidden
            />
            <span className="w-16 font-medium">{r.label}</span>
            <span className="text-muted-foreground tabular-nums">
              {r.detail}
              {r.value !== null && r.value >= 1 && (
                <span className="ml-1.5 font-medium text-foreground">✓</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
