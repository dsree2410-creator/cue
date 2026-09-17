import { formatCount } from "@cue/shared";
import type { VersionDistributionRow } from "@/lib/api";
import { colorForVersionIndex } from "./versionColors";
import styles from "./UsersByVersionTable.module.css";

function formatPercent(pct: number | null): string {
  return pct === null ? "—" : `${pct}%`;
}

/** Ported from Cue Admin Portal.dc.html's "Users by version" table — the
 * screen-reader-accessible counterpart to VersionDistribution's donut
 * (W15). */
export function UsersByVersionTable({ rows }: { rows: VersionDistributionRow[] }) {
  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <h2 className={styles.title}>Users by version</h2>
      </div>
      {rows.length === 0 ? (
        <p className={styles.empty}>No app activity in the last 30 days yet.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Version</th>
                <th scope="col">Code</th>
                <th scope="col" className={styles.usersCell}>
                  Users
                </th>
                <th scope="col">%</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.version_code}>
                  <td>
                    <span className={styles.versionCell}>
                      <span className={styles.dot} style={{ background: colorForVersionIndex(index) }} aria-hidden="true" />
                      {row.version_name}
                    </span>
                  </td>
                  <td>{row.version_code}</td>
                  <td className={styles.usersCell}>{formatCount(row.user_count)}</td>
                  <td>{formatPercent(row.percent_of_monthly_active)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
