// Little line drawings for the public website (2026-11-26, user's request).
// The design system has no illustrations, so these are new: simple outline
// drawings in the same spirit as Cue's Lucide icons (2px rounded strokes,
// no fills), coloured from the palette — a main line colour plus an amber
// accent. Purely decorative: every one is hidden from screen readers.

import type { ReactNode } from "react";

interface DrawingProps {
  /** Width and height in px. */
  size?: number;
  /** Main line colour. */
  color?: string;
  /** Accent colour (sound waves, the pin, the camera lens…). */
  accent?: string;
  className?: string;
}

function Svg({ size = 120, className, children }: { size?: number; className?: string; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {children}
    </svg>
  );
}

const MAIN = "#FFFFFF";
const ACCENT = "#FFB703";

/** Glasses with the small camera clipped to one side, sending out sound. */
export function GlassesDrawing({ size, color = MAIN, accent = ACCENT, className }: DrawingProps) {
  return (
    <Svg size={size} className={className}>
      <g stroke={color}>
        <rect x="16" y="52" width="36" height="26" rx="11" />
        <rect x="64" y="52" width="36" height="26" rx="11" />
        <path d="M52 61 Q58 55 64 61" />
        <path d="M16 58 L8 54" />
        <path d="M100 58 L108 54" />
        <rect x="6" y="38" width="18" height="12" rx="3" />
      </g>
      <g stroke={accent}>
        <circle cx="15" cy="44" r="3" />
        <path d="M30 30 Q34 36 30 42" />
        <path d="M36 25 Q43 36 36 47" />
      </g>
    </Svg>
  );
}

/** A person walking with a long cane. */
export function WalkingDrawing({ size, color = MAIN, accent = ACCENT, className }: DrawingProps) {
  return (
    <Svg size={size} className={className}>
      <g stroke={color}>
        <circle cx="54" cy="20" r="8" />
        <path d="M54 30 L50 60" />
        <path d="M52 38 L40 50" />
        <path d="M52 38 L66 48" />
        <path d="M50 60 L40 82 L36 98" />
        <path d="M50 60 L60 80 L66 98" />
      </g>
      <g stroke={accent}>
        <path d="M66 48 L82 98" />
        <path d="M18 104 H102" strokeDasharray="2 8" />
      </g>
    </Svg>
  );
}

/** A route winding to a map pin. */
export function RouteDrawing({ size, color = MAIN, accent = ACCENT, className }: DrawingProps) {
  return (
    <Svg size={size} className={className}>
      <g stroke={color}>
        <path d="M18 100 C 46 100, 34 64, 62 64 S 88 54, 90 48" strokeDasharray="3 7" />
        <circle cx="18" cy="100" r="4" />
      </g>
      <g stroke={accent}>
        <path d="M90 46 C 82 36 78 30 78 24 a12 12 0 0 1 24 0 c0 6 -4 12 -12 22 z" />
        <circle cx="90" cy="24" r="4" />
      </g>
    </Svg>
  );
}

/** A door, slightly open, with the sound Cue makes when it sees one. */
export function DoorDrawing({ size, color = MAIN, accent = ACCENT, className }: DrawingProps) {
  return (
    <Svg size={size} className={className}>
      <g stroke={color}>
        <path d="M30 104 V16 H74 V104" />
        <path d="M30 16 L56 24 V112 L30 104" />
        <circle cx="50" cy="64" r="2.5" />
        <path d="M20 104 H86" />
      </g>
      <g stroke={accent}>
        <path d="M84 50 Q90 58 84 66" />
        <path d="M92 44 Q101 58 92 72" />
      </g>
    </Svg>
  );
}

/** A phone speaking (sound waves leaving it). */
export function SpeakingDrawing({ size, color = MAIN, accent = ACCENT, className }: DrawingProps) {
  return (
    <Svg size={size} className={className}>
      <g stroke={color}>
        <rect x="30" y="14" width="44" height="88" rx="9" />
        <path d="M46 24 H58" />
        <circle cx="52" cy="90" r="3" />
        <path d="M40 46 H64" />
        <path d="M40 56 H58" />
      </g>
      <g stroke={accent}>
        <path d="M84 46 Q90 54 84 62" />
        <path d="M92 40 Q101 54 92 68" />
        <path d="M100 34 Q112 54 100 74" />
      </g>
    </Svg>
  );
}

/** The camera's view: corner brackets around a chair it has spotted. */
export function SpotDrawing({ size, color = MAIN, accent = ACCENT, className }: DrawingProps) {
  return (
    <Svg size={size} className={className}>
      <g stroke={accent}>
        <path d="M16 34 V16 H34" />
        <path d="M86 16 H104 V34" />
        <path d="M104 86 V104 H86" />
        <path d="M34 104 H16 V86" />
      </g>
      <g stroke={color}>
        <path d="M44 32 V66 H76 V88" />
        <path d="M44 66 V88" />
        <path d="M44 52 H70" />
        <path d="M70 52 V66" />
      </g>
    </Svg>
  );
}
