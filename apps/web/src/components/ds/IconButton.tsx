import type { ButtonHTMLAttributes } from "react";
import { Icon, type IconName } from "./Icon";
import styles from "./IconButton.module.css";

export type IconButtonTone = "plain" | "soft" | "solid" | "teal" | "inverse";
export type IconButtonSize = "sm" | "md" | "lg";
export type IconButtonShape = "circle" | "square";

const ICON_SIZE: Record<IconButtonSize, number> = { sm: 20, md: 24, lg: 28 };

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  /** Required — every icon-only control needs an accessible name
   * (handoff §10). Doubles as the native tooltip via `title`. */
  label: string;
  tone?: IconButtonTone;
  size?: IconButtonSize;
  shape?: IconButtonShape;
}

/** Ported from components/core/IconButton.jsx. */
export function IconButton({ icon, label, tone = "plain", size = "md", shape = "circle", className, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={[styles.iconButton, styles[`tone-${tone}`], styles[`size-${size}`], styles[`shape-${shape}`], className ?? ""].filter(Boolean).join(" ")}
      {...rest}
    >
      <Icon name={icon} size={ICON_SIZE[size]} />
    </button>
  );
}
