import type { ButtonHTMLAttributes, CSSProperties } from "react";
import { Icon, type IconName } from "./Icon";
import styles from "./Button.module.css";

export type ButtonTone = "primary" | "secondary" | "accent" | "danger" | "outline" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const ICON_SIZE: Record<ButtonSize, number> = { sm: 18, md: 20, lg: 24 };

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  children: string;
  tone?: ButtonTone;
  size?: ButtonSize;
  icon?: IconName;
  iconAfter?: IconName;
  fullWidth?: boolean;
}

/** Ported from components/core/Button.jsx. Hover/active/disabled states are
 * CSS pseudo-classes (Button.module.css) rather than the prototype's mouse-
 * event React state, so they also apply correctly to keyboard/touch users
 * the prototype's version silently ignored. A page needing a one-off color
 * override (e.g. the website hero's white-on-navy outline button that
 * flips to navy-on-white) can pass `style` with the button's own
 * `--btn-*` custom properties — inline styles win over the tone class. */
export function Button({ children, tone = "primary", size = "md", icon, iconAfter, fullWidth, className, style, ...rest }: ButtonProps) {
  const classes = [styles.button, styles[`tone-${tone}`], styles[`size-${size}`], fullWidth ? styles["full-width"] : "", className ?? ""]
    .filter(Boolean)
    .join(" ");

  return (
    <button type="button" className={classes} style={style as CSSProperties} {...rest}>
      {icon ? <Icon name={icon} size={ICON_SIZE[size]} /> : null}
      <span>{children}</span>
      {iconAfter ? <Icon name={iconAfter} size={ICON_SIZE[size]} /> : null}
    </button>
  );
}
