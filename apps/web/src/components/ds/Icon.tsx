import { icons, type IconName } from "@/theme/icons";

export type { IconName };

export interface IconProps {
  name: IconName;
  size?: number;
  stroke?: number;
  color?: string;
  /** An accessible name for a meaningful icon-only control. Omit for a
   * purely decorative icon (e.g. one already paired with visible text) —
   * it's then hidden from the accessibility tree instead. */
  label?: string;
  className?: string;
}

/** Ported from components/core/Icon.jsx — the design bundle fetches
 * lucide-static SVGs from an unpkg CDN mask-image at runtime; this renders
 * the same glyphs as real lucide-react components instead (never a
 * network fetch), pinned to the same lucide-static@0.428.0 icon set
 * (src/theme/icons.ts). */
export function Icon({ name, size = 24, stroke = 2, color = "currentColor", label, className }: IconProps) {
  const LucideIcon = icons[name];
  return (
    <LucideIcon
      width={size}
      height={size}
      strokeWidth={stroke}
      color={color}
      role={label ? "img" : "presentation"}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
      style={{ flex: "0 0 auto" }}
    />
  );
}
