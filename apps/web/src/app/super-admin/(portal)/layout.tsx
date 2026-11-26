import type { ReactNode } from "react";
import { Sidebar } from "@/components/portal/shell/Sidebar";
import { requirePortalSession } from "@/lib/portalAuth";
import styles from "./layout.module.css";

// Rendered per request so each page gets the nonce from middleware.ts
// (strict script CSP on the portal; security audit 2026-11-26).
export const dynamic = "force-dynamic";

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
