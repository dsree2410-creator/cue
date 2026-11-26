import type { ReactNode } from "react";
import Image from "next/image";
import cueMark from "../../../../public/images/cue-mark.png";
import styles from "./layout.module.css";

// Rendered per request so each page gets the nonce from middleware.ts
// (strict script CSP on the portal; security audit 2026-11-26).
export const dynamic = "force-dynamic";

/** Shared chrome for the four unauthenticated portal screens (login,
 * forgot-password, reset-password, accept-invite) — the design's login
 * card ported directly, minus the surrounding device-frame box the
 * prototype draws around every screen (that outer rounded, bordered,
 * fixed-1440px-wide box is prototype chrome, never product UI: see the
 * master prompt's "Prototype chrome is not product UI"). The gradient
 * background and white card are real; the frame around them was not. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className={styles.background}>
      <div className={styles.card}>
        <div className={styles.brand}>
          <Image src={cueMark} alt="" width={36} height={36} priority />
          <span className={styles.brandText}>
            <span className={styles.brandName}>Cue</span>
            <span className={styles.brandRole}>Super admin</span>
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}
