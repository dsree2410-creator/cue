import { icons, type IconName } from "@/theme/icons.ts";
import { colors } from "@/theme/colors.ts";

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  /**
   * A visible label read aloud, for the rare icon that carries meaning on
   * its own (most icons here are decorative next to labelled text — see
   * handoff §10: "every icon-only control has a label", which is enforced
   * on the *control* (Button/IconButton), not on every bare Icon).
   */
  accessibilityLabel?: string;
}

/** Ported from components/core/Icon.jsx. The source masks a CDN SVG behind
 * a colored `<span>`; lucide-react-native ships the same glyphs as real SVG
 * components, so this just forwards to the registry in theme/icons.ts. */
export function Icon({ name, size = 24, color = colors.brand.charcoal, strokeWidth = 2, accessibilityLabel }: IconProps) {
  const Glyph = icons[name];
  return (
    <Glyph
      width={size}
      height={size}
      color={color}
      strokeWidth={strokeWidth}
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={accessibilityLabel ? "yes" : "no-hide-descendants"}
    />
  );
}
