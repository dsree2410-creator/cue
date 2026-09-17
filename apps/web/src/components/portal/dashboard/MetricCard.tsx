import type { ReactNode } from "react";
import styles from "./MetricCard.module.css";

export interface MetricCardProps {
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  tone?: "default" | "brand";
}

/** Ported from Cue Admin Portal.dc.html's dashboard stat cards. */
export function MetricCard({ label, value, caption, tone = "default" }: MetricCardProps) {
  return (
    <div className={[styles.card, tone === "brand" ? styles.brand : ""].filter(Boolean).join(" ")}>
      <span className={styles.label}>{label}</span>
      <span className={styles.value}>{value}</span>
      {caption ? <span className={styles.caption}>{caption}</span> : null}
    </div>
  );
}
