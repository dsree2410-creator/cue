import type { ButtonHTMLAttributes, HTMLAttributes } from "react";
import { Icon } from "./Icon";
import styles from "./StatusAlert.module.css";

export type StatusAlertTone = "danger" | "warning" | "safe" | "info";

const TONE_ICON = {
  danger: "triangle-alert",
  warning: "circle-alert",
  safe: "check",
  info: "info",
} as const;

interface StatusAlertBaseProps {
  tone?: StatusAlertTone;
  title: string;
  detail?: string;
  /** Purely decorative — hidden from the accessibility tree; the row's own
   * role/label already communicates that it's actionable. */
  chevron?: boolean;
}

export type StatusAlertProps = StatusAlertBaseProps &
  (
    | ({ onClick: NonNullable<ButtonHTMLAttributes<HTMLButtonElement>["onClick"]> } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof StatusAlertBaseProps | "onClick">)
    | ({ onClick?: undefined } & Omit<HTMLAttributes<HTMLDivElement>, keyof StatusAlertBaseProps>)
  );

/** Ported from components/feedback/StatusAlert.jsx. Every colour signal is
 * duplicated in words (handoff §10) — title/detail carry the meaning, tone
 * only carries the accent color and icon. */
export function StatusAlert({ tone = "info", title, detail, chevron = true, onClick, className, ...rest }: StatusAlertProps) {
  const classes = [styles.alert, styles[`tone-${tone}`], className ?? ""].filter(Boolean).join(" ");
  const iconColor = tone === "warning" ? "var(--cue-navy)" : "#fff";

  const content = (
    <>
      <span className={styles.iconWrap}>
        <Icon name={TONE_ICON[tone]} size={24} color={iconColor} />
      </span>
      <span className={styles.body}>
        <span className={styles.title}>{title}</span>
        {detail ? <span className={styles.detail}>{detail}</span> : null}
      </span>
      {chevron ? <Icon name="chevron-right" size={22} color="var(--neutral-300)" /> : null}
    </>
  );

  if (onClick) {
    return (
      <button type="button" className={classes} onClick={onClick} {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)}>
        {content}
      </button>
    );
  }

  return (
    <div role={tone === "danger" ? "alert" : "status"} className={classes} {...(rest as HTMLAttributes<HTMLDivElement>)}>
      {content}
    </div>
  );
}
