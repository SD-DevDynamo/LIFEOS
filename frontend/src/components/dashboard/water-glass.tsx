/** A glass that fills with water. Purely visual; the numbers are shown next to it. */
export function WaterGlass({ fraction }: { fraction: number }) {
  const pct = Math.min(1, Math.max(0, fraction));
  return (
    <div
      aria-hidden
      className="relative h-24 w-16 shrink-0 overflow-hidden rounded-b-2xl rounded-t-md border-2 border-health/40 bg-health/5"
    >
      <div
        className="absolute inset-x-0 bottom-0 transition-[height] duration-700 ease-out"
        style={{ height: `${pct * 100}%` }}
      >
        <svg
          className="animate-wave absolute -top-2 left-0 h-3 w-[200%] fill-health/70"
          viewBox="0 0 200 12"
          preserveAspectRatio="none"
        >
          <path d="M0 6 Q 12.5 0 25 6 T 50 6 T 75 6 T 100 6 T 125 6 T 150 6 T 175 6 T 200 6 V12 H0 Z" />
        </svg>
        <div className="h-full w-full bg-gradient-to-b from-health/70 to-health" />
      </div>
      <div className="absolute inset-y-2 left-1.5 w-1 rounded-full bg-white/25" />
    </div>
  );
}
