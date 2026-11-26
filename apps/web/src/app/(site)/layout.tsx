import type { ReactNode } from "react";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { siteCopy } from "@/copy/site";
import styles from "./layout.module.css";

/** Wraps every page on the public marketing site (`/`, `/privacy`,
 * `/terms`) with the shared header and footer. The Super Admin portal
 * (`/super-admin`) lives outside this route group with its own layout —
 * see docs/decisions.md's Phase 3 section on why the two surfaces share
 * one Next.js app but never one chrome. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className={styles.site}>
      <a href="#main" className={styles.skipLink}>
        {siteCopy.skipLink}
      </a>
      <Header />
      <main id="main">{children}</main>
      <Footer />
    </div>
  );
}
