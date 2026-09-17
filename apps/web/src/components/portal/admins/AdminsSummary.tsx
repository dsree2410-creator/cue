import type { TeamListResponse } from "@/lib/api";
import styles from "./AdminsSummary.module.css";

/** Ported from Cue Admin Portal.dc.html's role-counts row. */
export function AdminsSummary({ counts }: { counts: TeamListResponse["counts"] }) {
  return (
    <div className={styles.grid}>
      <div className={styles.card}>
        <span className={styles.label}>Super admins</span>
        <span className={styles.value}>{counts.super_admins}</span>
        <span className={styles.caption}>Can publish releases and manage admins</span>
      </div>
      <div className={styles.card}>
        <span className={styles.label}>Admins</span>
        <span className={styles.value}>{counts.admins}</span>
        <span className={styles.caption}>Can publish releases only</span>
      </div>
      <div className={styles.card}>
        <span className={styles.label}>Pending invites</span>
        <span className={styles.value}>{counts.pending_invites}</span>
        <span className={styles.caption}>Invites expire after 7 days</span>
      </div>
    </div>
  );
}
