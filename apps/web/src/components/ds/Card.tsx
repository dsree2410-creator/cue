import type { HTMLAttributes } from "react";
import styles from "./Card.module.css";

export type CardTone = "default" | "sunken" | "brand" | "teal" | "accent";
export type CardPadding = "none" | "sm" | "md" | "lg";
export type CardElevation = "none" | "sm" | "md" | "lg";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  elevation?: CardElevation;
  padding?: CardPadding;
  /** A CSS-only hover lift — this alone does not make the card keyboard-
   * operable. Every actual interactive surface in this app's screens puts
   * a real button/link inside the card rather than relying on `interactive`
   * for the click target, matching how the design bundle itself never
   * exercises this prop against a real screen. */
  interactive?: boolean;
}

/** Ported from components/core/Card.jsx. The prototype tracks hover with
 * mouse-event React state; here it's a plain CSS :hover rule instead, since
 * that's simpler, has no hydration cost, and (unlike the mouse-only JS
 * version) doesn't silently do nothing for anyone not using a mouse. */
export function Card({ tone = "default", elevation = "sm", padding = "md", interactive, className, children, ...rest }: CardProps) {
  const classes = [
    styles.card,
    styles[`tone-${tone}`],
    styles[`padding-${padding}`],
    styles[`elevation-${elevation}`],
    interactive ? styles.interactive : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}
