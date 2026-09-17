import type { ReactNode } from "react";
import { Sidebar } from "@/components/portal/shell/Sidebar";
import { requirePortalSession } from "@/lib/portalAuth";
import styles from "./layout.module.css";

/** Wraps every authenticated Super Admin page. `requirePortalSession()` is
 * the real authorization gate (src/lib/portalAuth.ts) — server-side, run
 * on every render of every page under this layout, never client-only and
 * never the middleware.ts fast-path bounce alone. */
export default async function PortalLayout({ children }: { children: ReactNode }) {
  const admin = await requirePortalSession();

  return (
    <div className={styles.shell}>
      <Sidebar admin={admin} />
      <div className={styles.content}>
        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}
