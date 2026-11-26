import { formatBytes, formatCount, formatDate } from "@cue/shared";
import { Badge } from "@/components/ds/Badge";
import type { ReleaseListRow } from "@/lib/api";
import { RELEASE_STATUS_LABEL, RELEASE_STATUS_TONE } from "./releaseStatus";
import styles from "./RecentReleasesTable.module.css";

/** Ported from Cue Admin Portal.dc.html's "Recent releases" table. */
export function RecentReleasesTable({ rows }: { rows: ReleaseListRow[] }) {
  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <h2 className={styles.title}>Recent releases</h2>
        <span className={styles.subtitle}>Last {rows.length} builds</span>
      </div>
      {rows.length === 0 ? (
        <p className={styles.empty}>No releases have been created yet.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Version</th>
                <th scope="col">Code</th>
                <th scope="col">Release date</th>
                <th scope="col">APK size</th>
                <th scope="col" className={styles.numeric}>
                  Downloads
                </th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className={styles.versionName}>{row.version_name}</td>
                  <td>{row.version_code}</td>
                  <td>{row.published_at ? formatDate(row.published_at) : "—"}</td>
                  <td>{row.apk_size_bytes ? formatBytes(row.apk_size_bytes) : "—"}</td>
                  <td className={styles.numeric}>{formatCount(row.download_count)}</td>
                  <td>
                    <Badge tone={RELEASE_STATUS_TONE[row.display_status]}>{RELEASE_STATUS_LABEL[row.display_status]}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
