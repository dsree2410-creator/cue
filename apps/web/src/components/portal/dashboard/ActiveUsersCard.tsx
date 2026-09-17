"use client";

import { useState } from "react";
import { formatCount } from "@cue/shared";
import type { DashboardMetrics } from "@/lib/api";
import styles from "./ActiveUsersCard.module.css";

type Span = "daily" | "weekly" | "monthly";

const SPAN_LABEL: Record<Span, { button: string; comparison: string }> = {
  daily: { button: "D", comparison: "vs yesterday" },
  weekly: { button: "W", comparison: "vs last week" },
  monthly: { button: "M", comparison: "vs last month" },
};

function formatPercentChange(fraction: number | null): { text: string; direction: "up" | "down" | "flat" } {
  if (fraction === null) return { text: "No data for the prior period", direction: "flat" };
  const percent = fraction * 100;
  const sign = percent > 0 ? "+" : "";
  const direction = percent > 0 ? "up" : percent < 0 ? "down" : "flat";
  return { text: `${sign}${percent.toFixed(1)}%`, direction };
}

/** Ported from Cue Admin Portal.dc.html's Active users card — the D/W/M
 * toggle is real interactivity (all three windows already come back from
 * admin_dashboard_metrics), not a prototype-only control. */
export function ActiveUsersCard({ activeUsers }: { activeUsers: DashboardMetrics["active_users"] }) {
  const [span, setSpan] = useState<Span>("monthly");
  const window = activeUsers[span];
  const change = formatPercentChange(window.percent_change);

  return (
    <div className={styles.card}>
      <div className={styles.top}>
        <span className={styles.label}>Active users</span>
        <div className={styles.spanSwitch} role="group" aria-label="Time window">
          {(Object.keys(SPAN_LABEL) as Span[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={span === key}
              className={[styles.spanButton, span === key ? styles.spanButtonActive : ""].filter(Boolean).join(" ")}
              onClick={() => setSpan(key)}
            >
              {SPAN_LABEL[key].button}
            </button>
          ))}
        </div>
      </div>
      <span className={styles.value}>{formatCount(window.current)}</span>
      <span className={[styles.delta, styles[`delta${change.direction === "up" ? "Up" : change.direction === "down" ? "Down" : "Flat"}`]].join(" ")}>
        {change.text} {SPAN_LABEL[span].comparison}
      </span>
    </div>
  );
}
