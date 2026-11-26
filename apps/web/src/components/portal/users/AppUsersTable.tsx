import { formatDate, formatRelativeDay } from "@cue/shared";
import { Badge } from "@/components/ds/Badge";
import { initialsFor } from "@/lib/initials";
import type { AppUserRow } from "@/lib/api";
import { AppUsersSearch } from "./AppUsersSearch";
import styles from "./AppUsersTable.module.css";

function matchLabel(totalCount: number, query: string): string {
  if (query) {
    return totalCount === 0 ? `No matches for "${query}"` : `${totalCount} match${totalCount === 1 ? "" : "es"} for "${query}"`;
  }
  return `${totalCount} user${totalCount === 1 ? "" : "s"}`;
}

/** Ported from Cue Admin Portal.dc.html's "Registered users" card. */
export function AppUsersTable({ rows, totalCount, query }: { rows: AppUserRow[]; totalCount: number; query: string }) {
  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <div className={styles.headText}>
          <h2 className={styles.title}>Registered users</h2>
          <span className={styles.matchLabel}>{matchLabel(totalCount, query)}</span>
        </div>
        <div className={styles.searchWrap}>
          <AppUsersSearch initialValue={query} />
        </div>
      </div>

      {rows.length === 0 ? (
        <p className={styles.empty}>{query ? "No user matches that name or email." : "No app users have registered yet."}</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">App version</th>
                <th scope="col">Joined</th>
                <th scope="col">Last active</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.user_id}>
                  <td>
                    <span className={styles.nameCell}>
                      <span className={styles.avatar} aria-hidden="true">
                        {initialsFor(row.full_name)}
                      </span>
                      <span className={styles.name}>{row.full_name}</span>
                    </span>
                  </td>
                  <td>{row.email}</td>
                  <td>{row.last_app_version_name ? <Badge tone="neutral">{row.last_app_version_name}</Badge> : "—"}</td>
                  <td>{formatDate(row.joined_at)}</td>
                  <td className={styles.lastActive}>{formatRelativeDay(row.last_active_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
