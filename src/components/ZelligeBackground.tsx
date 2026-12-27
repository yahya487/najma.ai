import type { ZelligeTheme } from "../types";

interface ZelligeBackgroundProps {
  theme?: ZelligeTheme;
  opacity?: number;
}

const THEME_PALETTES: Record<
  ZelligeTheme,
  {
    bg: string;
    tileField: string;
    kite: string;
    chevron: string;
    starA: string;
    starB: string;
    gold: string;
    emeraldCenter: string;
    petal: string;
    wash1: string;
    wash2: string;
  }
> = {
  fez: {
    bg: "radial-gradient(circle at 18% 12%, #F5EFE4 0%, #E7DFCF 45%, #D9CFC0 100%)",
    tileField: "#EFE7D8",
    kite: "#0B6E4F",
    chevron: "#C85A32",
    starA: "#0F3D68",
    starB: "#6050DC",
    gold: "#D4AF37",
    emeraldCenter: "#0B6E4F",
    petal: "#FDFBF7",
    wash1: "rgba(15, 61, 104, 0.34)",
    wash2: "rgba(212, 175, 55, 0.42)",
  },
  emerald: {
    bg: "radial-gradient(circle at 22% 14%, #EFF7F2 0%, #DCECE3 48%, #C8DDD2 100%)",
    tileField: "#E6F1EA",
    kite: "#0F3D68",
    chevron: "#D4AF37",
    starA: "#0B6E4F",
    starB: "#0F6B5D",
    gold: "#D4AF37",
    emeraldCenter: "#C85A32",
    petal: "#FDFBF7",
    wash1: "rgba(11, 110, 79, 0.38)",
    wash2: "rgba(212, 175, 55, 0.36)",
  },
  midnight: {
    bg: "radial-gradient(circle at 25% 15%, #112A4A 0%, #0A1B31 52%, #050E1B 100%)",
    tileField: "#0E223A",
    kite: "#0B6E4F",
    chevron: "#8C4227",
    starA: "#164E82",
    starB: "#4C3EB8",
    gold: "#D4AF37",
    emeraldCenter: "#0B6E4F",
    petal: "#17304F",
    wash1: "rgba(96, 80, 220, 0.25)",
    wash2: "rgba(212, 175, 55, 0.24)",
  },
};

export function ZelligeBackground({
  theme = "fez",
  opacity = 0.92,
}: ZelligeBackgroundProps) {
  const p = THEME_PALETTES[theme];
  const clampedOpacity = Math.min(1, Math.max(0.2, opacity));

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none transition-colors duration-500"
      aria-hidden="true"
    >
      {/* Sunlit ceramic or midnight sky base */}
      <div className="absolute inset-0" style={{ background: p.bg }} />

      {/* Repeating authentic 8-pointed khatam Zellige mosaic */}
      <svg
        className="absolute inset-0 w-full h-full transition-opacity duration-300"
        style={{ opacity: clampedOpacity }}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id={`najma-zellige-tile-${theme}`}
            width="160"
            height="160"
            patternUnits="userSpaceOnUse"
          >
            <polygon
              points="80,0 160,80 80,160 0,80"
              fill={p.tileField}
              fillOpacity={theme === "midnight" ? "0.78" : "0.72"}
              stroke={p.gold}
              strokeWidth="1.25"
              strokeOpacity={theme === "midnight" ? "0.45" : "0.8"}
            />

            <g
              fill={p.kite}
              fillOpacity={theme === "midnight" ? "0.42" : "0.46"}
              stroke={p.gold}
              strokeWidth="1.1"
              strokeOpacity={theme === "midnight" ? "0.52" : "0.82"}
            >
              <polygon points="80,4 98,24 80,42 62,24" />
              <polygon points="80,118 98,136 80,156 62,136" />
              <polygon points="4,80 24,62 42,80 24,98" />
              <polygon points="118,80 136,62 156,80 136,98" />
            </g>

            <g
              fill={p.chevron}
              fillOpacity={theme === "midnight" ? "0.38" : "0.4"}
              stroke={p.gold}
              strokeWidth="1"
              strokeOpacity={theme === "midnight" ? "0.48" : "0.78"}
            >
              <polygon points="42,42 62,24 54,54 24,62" />
              <polygon points="118,42 136,62 106,54 98,24" />
              <polygon points="118,118 98,136 106,106 136,98" />
              <polygon points="42,118 24,98 54,106 62,136" />
            </g>

            <g stroke={p.gold} strokeWidth="1.15" strokeOpacity={theme === "midnight" ? "0.35" : "0.72"}>
              <line x1="0" y1="40" x2="40" y2="0" />
              <line x1="120" y1="0" x2="160" y2="40" />
              <line x1="0" y1="120" x2="40" y2="160" />
              <line x1="120" y1="160" x2="160" y2="120" />
            </g>

            {[
              [0, 0],
              [160, 0],
              [0, 160],
              [160, 160],
            ].map(([cx, cy], idx) => (
              <g key={idx} transform={`translate(${cx}, ${cy})`}>
                <rect
                  x="-26"
                  y="-26"
                  width="52"
                  height="52"
                  fill={p.starA}
                  fillOpacity="0.56"
                  stroke={p.gold}
                  strokeWidth="1.35"
                  strokeOpacity={theme === "midnight" ? "0.6" : "0.92"}
                />
                <rect
                  x="-26"
                  y="-26"
                  width="52"
                  height="52"
                  transform="rotate(45)"
                  fill={p.kite}
                  fillOpacity="0.5"
                  stroke={p.gold}
                  strokeWidth="1.35"
                  strokeOpacity={theme === "midnight" ? "0.6" : "0.92"}
                />
                <circle
                  r="14"
                  fill={p.petal}
                  fillOpacity="0.94"
                  stroke={p.gold}
                  strokeWidth="1.15"
                  strokeOpacity="0.9"
                />
                <polygon
                  points="0,-9 9,0 0,9 -9,0"
                  fill={p.chevron}
                  fillOpacity="0.82"
                  stroke={p.gold}
                  strokeWidth="0.85"
                />
                <circle r="3" fill={p.gold} />
              </g>
            ))}

            <g transform="translate(80, 80)">
              <polygon
                points="0,-42 13,-30 30,-30 30,-13 42,0 30,13 30,30 13,30 0,42 -13,30 -30,30 -30,13 -42,0 -30,-13 -30,-30 -13,-30"
                fill={p.petal}
                fillOpacity="0.95"
                stroke={p.gold}
                strokeWidth="1.35"
                strokeOpacity={theme === "midnight" ? "0.62" : "0.92"}
              />
              <rect
                x="-24"
                y="-24"
                width="48"
                height="48"
                fill={p.starA}
                fillOpacity={theme === "midnight" ? "0.78" : "0.68"}
                stroke={p.gold}
                strokeWidth="1.4"
                strokeOpacity="0.95"
              />
              <rect
                x="-24"
                y="-24"
                width="48"
                height="48"
                transform="rotate(45)"
                fill={p.starB}
                fillOpacity={theme === "midnight" ? "0.52" : "0.48"}
                stroke="#E8CF72"
                strokeWidth="1.4"
                strokeOpacity="0.95"
              />
              <polygon
                points="0,-17 12,-12 17,0 12,12 0,17 -12,12 -17,0 -12,-12"
                fill={p.petal}
                fillOpacity="0.96"
                stroke="#A6831E"
                strokeWidth="1.15"
                strokeOpacity="0.92"
              />
              <polygon
                points="0,-10 10,0 0,10 -10,0"
                fill={p.emeraldCenter}
                fillOpacity="0.85"
                stroke={p.gold}
                strokeWidth="1"
              />
              <circle r="2.8" fill={p.gold} />
            </g>

            <circle cx="80" cy="0" r="2.6" fill={p.gold} fillOpacity="0.9" />
            <circle cx="80" cy="160" r="2.6" fill={p.gold} fillOpacity="0.9" />
            <circle cx="0" cy="80" r="2.6" fill={p.gold} fillOpacity="0.9" />
            <circle cx="160" cy="80" r="2.6" fill={p.gold} fillOpacity="0.9" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#najma-zellige-tile-${theme})`} />
      </svg>

      {/* Atmospheric courtyard depth washes */}
      <div
        className="absolute -top-32 -left-24 w-[520px] h-[520px] rounded-full opacity-35"
        style={{ background: `radial-gradient(circle, ${p.wash1} 0%, transparent 70%)` }}
      />
      <div
        className="absolute -top-20 -right-24 w-[480px] h-[480px] rounded-full opacity-30"
        style={{ background: `radial-gradient(circle, ${p.wash2} 0%, transparent 70%)` }}
      />
    </div>
  );
}
