import type { ReactNode } from "react";
import styles from "./PortalHeader.module.css";

export interface PortalHeaderProps {
  title: string;
  subtitle: string;
  /** A page's own primary action (e.g. "Add release", "Invite admin") —
   * each page supplies its own, since it varies per screen (Tasks 41-46). */
  action?: ReactNode;
}

/** Ported from Cue Admin Portal.dc.html's persistent `isApp` header, minus
 * the "Sample data" pill — that reads as a prototyping-tool annotation
 * reminding a demo viewer the numbers are fake, not something a real admin
 * dashboard would show its own signed-in users (see Phase 3 report's
 * "Design Gaps and Adaptations"). */
export function PortalHeader({ title, subtitle, action }: PortalHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.titleGroup}>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.subtitle}>{subtitle}</p>
      </div>
      {action ? <div className={styles.actions}>{action}</div> : null}
    </header>
  );
}
