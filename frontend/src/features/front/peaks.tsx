import { cn } from "cn";

/**
 * Mountains after sunset, drawn. `light` from 0 to 100 is how much of the last red light is still on them. All colours are
 * mixed in CSS, so they glide, and the night has its own. `tall` leaves more air above them.
 */
export function Peaks({ light, tall, className }: { light: number; tall?: boolean; className?: string }) {
  const mix = (warm: string, cold: string) => `color-mix(in oklab, var(${warm}) ${light}%, var(${cold}))`;
  const slow = { transition: "fill 0.35s linear, stop-color 0.35s linear, transform 0.35s linear, opacity 0.35s linear" };
  return (
    <svg
      aria-hidden
      viewBox={tall ? "0 -200 560 440" : "0 0 560 240"}
      preserveAspectRatio="xMidYMax slice"
      className={cn(
        "[--air-1:#ffd2c4] [--air-2:#fff1e2] [--dusk-1:#cfdcf2] [--dusk-2:#eef3fb] [--far-1:#f6b3a6] [--far-2:#b9c9e6] [--fire-1:#ff7d5c] [--fire-2:#a9bbe0] [--mid-1:#7d7fd8] [--mid-2:#7f94c4] [--near-1:#2f3f9e] [--near-2:#3d5189] [--sun:#ff8d5f]",
        "dark:[--air-1:#3a1f38] dark:[--air-2:#74393a] dark:[--dusk-1:#0f1524] dark:[--dusk-2:#1c2740] dark:[--far-1:#8a4650] dark:[--far-2:#2a3857] dark:[--fire-1:#ff7a5c] dark:[--fire-2:#4a5f8e] dark:[--mid-1:#3d3a78] dark:[--mid-2:#22304f] dark:[--near-1:#161a3c] dark:[--near-2:#121a2e] dark:[--sun:#ffa27a]",
        className,
      )}
    >
      <defs>
        <linearGradient id="air" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: mix("--air-1", "--dusk-1"), ...slow }} />
          <stop offset="0.8" style={{ stopColor: mix("--air-2", "--dusk-2"), ...slow }} />
        </linearGradient>
      </defs>
      <rect y={tall ? -200 : 0} width="560" height={tall ? 440 : 240} fill="url(#air)" />
      <circle cx="104" cy="150" r="24" fill="var(--sun)" style={{ transform: `translateY(${(100 - light) * 0.9}px)`, opacity: 0.35 + light / 160, ...slow }} />
      <path d="M0 176 48 142l34 22 52-42 44 34 38-24 60 46 58-50 46 32 54-46 50 40 36-22 40 30v78H0z" style={{ fill: mix("--far-1", "--far-2"), ...slow }} />
      {/* The two tops of the logo. The side that looks to the sun keeps the light the longest. */}
      <g style={{ fill: mix("--mid-1", "--mid-2"), ...slow }}>
        <path d="M118 240 246 74l56 74 62-96 132 188z" />
      </g>
      <g style={{ fill: mix("--fire-1", "--fire-2"), ...slow }}>
        <path d="M246 74 118 240h52l32-46 14 12 22-44 16 14 10-32z" />
        <path d="M364 52 302 148l-20 30 26 30 18-32 14 10 16-46 14 12z" />
      </g>
      <path d="M0 214c60-26 108-12 160-2s96-22 160-10 110 26 240-14v52H0z" style={{ fill: mix("--near-1", "--near-2"), ...slow }} />
    </svg>
  );
}
