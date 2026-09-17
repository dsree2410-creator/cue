import { siteCopy } from "@/copy/site";
import styles from "./Hero.module.css";

/** Ported from Cue Website.dc.html's hero section.
 *
 * W4: the design's `<image-slot id="cue-hero-glasses">` is an empty
 * placeholder awaiting a real product photo (handoff §7 — "still needed
 * from the client"). No placeholder text or fake image ships; this
 * renders as a neutral decorative surface until a real photo exists
 * (LAUNCH BLOCKER — see docs/phase-3-report.md). */
export function Hero() {
  const { hero } = siteCopy;
  return (
    <section className={styles.hero}>
      <div className={styles.grid}>
        <div className={styles.copy}>
          <span className={styles.overline}>{hero.overline}</span>
          <h1 className={styles.title}>{hero.title}</h1>
          <p className={styles.subline}>{hero.subline}</p>
          <a href="#download" className={styles.cta}>
            {hero.cta}
          </a>
          <p className={styles.finePrint}>{hero.finePrint}</p>
        </div>
        <div className={styles.visual}>
          <div className={styles.imageSlot} aria-hidden="true" />
          <div className={styles.phoneMock} aria-hidden="true">
            <div className={styles.phoneStatusBar}>
              <span>{hero.phoneMock.time}</span>
              <span>{hero.phoneMock.status}</span>
            </div>
            <div className={styles.phoneBrand}>{hero.phoneMock.brand}</div>
            <div className={styles.phoneBody}>
              <div className={styles.phoneListening}>
                <span className={styles.phoneListeningDot} />
                <span className={styles.phoneListeningLabel}>{hero.phoneMock.listening}</span>
              </div>
              <div className={styles.phoneAlert}>
                <span className={`${styles.phoneAlertDot} ${styles.danger}`} />
                <span className={styles.phoneAlertText}>
                  <span className={styles.phoneAlertTitle}>{hero.phoneMock.obstacleTitle}</span>
                  <span className={styles.phoneAlertDetail}>{hero.phoneMock.obstacleDetail}</span>
                </span>
              </div>
              <div className={styles.phoneAlert}>
                <span className={`${styles.phoneAlertDot} ${styles.safe}`} />
                <span className={styles.phoneAlertText}>
                  <span className={styles.phoneAlertTitle}>{hero.phoneMock.clearTitle}</span>
                  <span className={styles.phoneAlertDetail}>{hero.phoneMock.clearDetail}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
