/**
 * The cycle as a ring: one segment per day. Period days are filled, the
 * fertile window (own cycle only) is lighter, today has a marker. The text
 * next to it always states the same facts in words.
 */
export function CycleRing({
  cycleDays,
  periodDays,
  cycleDay,
  fertile,
  size = 150,
}: {
  cycleDays: number;
  periodDays: number;
  cycleDay: number | null;
  fertile: [number, number] | null; // day numbers within the cycle, inclusive
  size?: number;
}) {
  const r = size / 2 - 12;
  const c = size / 2;
  const gap = 0.012;
  const segs = Array.from({ length: cycleDays }, (_, i) => {
    const day = i + 1;
    const a0 = (i / cycleDays + gap) * 2 * Math.PI - Math.PI / 2;
    const a1 = ((i + 1) / cycleDays - gap) * 2 * Math.PI - Math.PI / 2;
    const p0 = [c + r * Math.cos(a0), c + r * Math.sin(a0)];
    const p1 = [c + r * Math.cos(a1), c + r * Math.sin(a1)];
    const kind =
      day <= periodDays
        ? "period"
        : fertile && day >= fertile[0] && day <= fertile[1]
          ? "fertile"
          : "plain";
    return {
      day,
      d: `M ${p0[0]} ${p0[1]} A ${r} ${r} 0 0 1 ${p1[0]} ${p1[1]}`,
      kind,
    };
  });
  const todayIdx = cycleDay && cycleDay <= cycleDays ? cycleDay - 1 : null;
  const ta =
    todayIdx === null
      ? null
      : ((todayIdx + 0.5) / cycleDays) * 2 * Math.PI - Math.PI / 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden
      className="shrink-0"
    >
      {segs.map((s) => (
        <path
          key={s.day}
          d={s.d}
          fill="none"
          strokeWidth={10}
          strokeLinecap="round"
          className={
            s.kind === "period"
              ? "stroke-cycle"
              : s.kind === "fertile"
                ? "stroke-cycle/35"
                : "stroke-muted"
          }
        />
      ))}
      {ta !== null && (
        <circle
          cx={c + r * Math.cos(ta)}
          cy={c + r * Math.sin(ta)}
          r={8}
          className="fill-background stroke-foreground"
          strokeWidth={3}
        />
      )}
      <text
        x={c}
        y={c - 4}
        textAnchor="middle"
        className="fill-foreground text-2xl font-semibold"
      >
        {cycleDay && cycleDay <= cycleDays ? cycleDay : "–"}
      </text>
      <text
        x={c}
        y={c + 16}
        textAnchor="middle"
        className="fill-muted-foreground text-[11px]"
      >
        {cycleDay && cycleDay <= cycleDays
          ? `day of ${cycleDays}`
          : `${cycleDays}-day cycle`}
      </text>
    </svg>
  );
}
