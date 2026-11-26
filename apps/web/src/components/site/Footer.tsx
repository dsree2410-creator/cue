import Image from "next/image";
import Link from "next/link";
import { siteCopy } from "@/copy/site";
import cueMark from "../../../public/images/cue-mark.png";
import styles from "./Footer.module.css";

/** Ported from Cue Website.dc.html's footer. The design's #privacy/#terms
 * in-page anchors are replaced with real routes (W5) since those pages
 * don't exist as sections on this page. */
export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.grid}>
        <div className={styles.brandColumn}>
          <div className={styles.brand}>
            <Image src={cueMark} alt="" width={32} height={32} />
            <span className={styles.brandName}>{siteCopy.header.wordmark}</span>
          </div>
          <p className={styles.tagline}>{siteCopy.footer.tagline}</p>
        </div>
        <div className={styles.column}>
          <span className={styles.columnLabel}>{siteCopy.footer.contactLabel}</span>
          <a href={`mailto:${siteCopy.footer.contactEmail}`} className={styles.link}>
            {siteCopy.footer.contactEmail}
          </a>
        </div>
        <div className={styles.column}>
          <span className={styles.columnLabel}>{siteCopy.footer.legalLabel}</span>
          <Link href="/privacy" className={styles.link}>
            {siteCopy.footer.privacy}
          </Link>
          <Link href="/terms" className={styles.link}>
            {siteCopy.footer.terms}
          </Link>
        </div>
      </div>
      <div className={styles.legal}>{siteCopy.footer.copyright}</div>
    </footer>
  );
}
