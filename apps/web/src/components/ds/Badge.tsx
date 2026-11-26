import type { HTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import styles from "./Badge.module.css";

export type BadgeTone = "warning" | "danger" | "safe" | "navy" | "teal" | "neutral";
export type BadgeSize = "sm" | "md";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  icon?: IconName;
  size?: BadgeSize;
  children: ReactNode;
}

/** Ported from components/core/Badge.jsx. Every status chip's text carries
 * its own meaning (handoff §10: "every colour signal is duplicated in
 * words") — Badge never relies on tone alone. */
export function Badge({ tone = "neutral", icon, size = "md", className, children, ...rest }: BadgeProps) {
  return (
    <span className={[styles.badge, styles[`tone-${tone}`], styles[`size-${size}`], className ?? ""].filter(Boolean).join(" ")} {...rest}>
      {icon ? <Icon name={icon} size={size === "sm" ? 14 : 16} /> : null}
      {children}
    </span>
  );
}
