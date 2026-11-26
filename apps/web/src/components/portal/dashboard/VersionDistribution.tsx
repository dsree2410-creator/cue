import { formatCount } from "@cue/shared";
import type { VersionDistributionRow } from "@/lib/api";
import { colorForVersionIndex } from "./versionColors";
import styles from "./VersionDistribution.module.css";

function formatPercent(pct: number | null): string {
  return pct === null ? "—" : `${pct}%`;
}

/** Ported from Cue Admin Portal.dc.html's "Version distribution" card.
 * W15: a CSS-built donut (conic-gradient), no charting library — the
 * design's own Donut/Bar switcher was a design-tool preview control for
 * comparing options while building, not a real end-user feature, so only
 * the donut ships here. The "Users by version" table (rendered alongside
 * it, not by this component) already gives screen readers the same data. */
export function VersionDistribution({ rows }: { rows: VersionDistributionRow[] }) {
  const totalUsers = rows.reduce((sum, row) => sum + row.user_count, 0);

  if (rows.length === 0) {
    return (
      <div className={styles.card}>
        <div className={styles.head}>
          <h2 className={styles.title}>Version distribution</h2>
        </div>
        <p className={styles.empty}>No app activity in the last 30 days yet.</p>
      </div>
    );
  }

  const stops = rows
    .reduce<{ segments: string[]; cumulative: number }>(
      (acc, row, index) => {
        const end = acc.cumulative + (row.percent_of_monthly_active ?? 0);
        return { segments: [...acc.segments, `${colorForVersionIndex(index)} ${acc.cumulative}% ${end}%`], cumulative: end };
      },
      { segments: [], cumulative: 0 },
    )
    .segments.join(", ");

  const top = rows[0];

  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <h2 className={styles.title}>Version distribution</h2>
        <span className={styles.totalLabel}>{formatCount(totalUsers)} active users</span>
      </div>
      <div className={styles.body}>
        <div className={styles.donut} style={{ background: `conic-gradient(${stops})` }} role="img" aria-label={`${formatPercent(top.percent_of_monthly_active)} of active users are on version ${top.version_name}`}>
          <div className={styles.donutHole}>
            <span className={styles.donutPercent}>{formatPercent(top.percent_of_monthly_active)}</span>
            <span className={styles.donutCaption}>on {top.version_name}</span>
          </div>
        </div>
        <ul className={styles.legend}>
          {rows.map((row, index) => (
            <li key={row.version_code} className={styles.legendRow}>
              <span className={styles.legendDot} style={{ background: colorForVersionIndex(index) }} aria-hidden="true" />
              <span className={styles.legendName}>{row.version_name}</span>
              <span className={styles.legendPct}>{formatPercent(row.percent_of_monthly_active)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
