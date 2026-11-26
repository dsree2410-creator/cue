import { siteCopy } from "@/copy/site";
import { Icon } from "@/components/ds";
import { GlassesDrawing, RouteDrawing, WalkingDrawing } from "@/components/site/Drawings";
import styles from "./Hero.module.css";

/** Ported from Cue Website.dc.html's hero section.
 *
 * 2026-11-26: the phone shows the app's real Guiding screen (app bar, the
 * teal "Speaking" banner, the camera box, a direction, obstacle alerts in
 * Cue's own words, Repeat / Stop), rebuilt here rather than a picture so it
 * stays sharp and true. The design's empty product-photo slot now holds line
 * drawings (glasses with the camera, a walk with a cane, a route) until a
 * real photo of the glasses exists. */
export function Hero() {
  const { hero } = siteCopy;
  const phone = hero.phoneMock;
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
          <div className={styles.drawings} aria-hidden="true">
            <GlassesDrawing size={170} className={styles.drawingGlasses} />
            <div className={styles.drawingRow}>
              <WalkingDrawing size={110} color="#A9D2D8" />
              <RouteDrawing size={110} color="#A9D2D8" />
            </div>
          </div>
          <div className={styles.phoneMock} aria-hidden="true">
            <div className={styles.phoneStatusBar}>
              <span>{phone.time}</span>
            </div>
            <div className={styles.phoneAppBar}>{phone.title}</div>
            <div className={styles.phoneBody}>
              <div className={styles.phoneSpeaking}>
                <span className={styles.phoneSpeakingDisc}>
                  <Icon name="volume-2" size={16} color="#fff" />
                </span>
                <span className={styles.phoneText}>
                  <span className={styles.phoneSpeakingTitle}>{phone.speaking}</span>
                  <span className={styles.phoneSpeakingDetail}>{phone.speakingDetail}</span>
                </span>
              </div>
              <div className={styles.phoneCamera}>{phone.camera}</div>
              <div className={styles.phoneCard}>
                <span className={`${styles.phoneDisc} ${styles.safe}`}>
                  <Icon name="check" size={14} color="#fff" />
                </span>
                <span className={styles.phoneText}>
                  <span className={`${styles.phoneCardTitle} ${styles.safeText}`}>{phone.directionsTitle}</span>
                  <span className={styles.phoneCardDetail}>{phone.directionsDetail}</span>
                </span>
              </div>
              <span className={styles.phoneLabel}>{phone.alertsLabel}</span>
              {phone.alerts.map((alert) => (
                <div key={alert.detail} className={styles.phoneCard}>
                  <span className={`${styles.phoneDisc} ${styles.danger}`}>
                    <Icon name="triangle-alert" size={14} color="#fff" />
                  </span>
                  <span className={styles.phoneText}>
                    <span className={`${styles.phoneCardTitle} ${styles.dangerText}`}>{alert.title}</span>
                    <span className={styles.phoneCardDetail}>{alert.detail}</span>
                  </span>
                </div>
              ))}
              <div className={styles.phoneButtons}>
                <span className={`${styles.phoneButton} ${styles.repeat}`}>{phone.repeat}</span>
                <span className={`${styles.phoneButton} ${styles.stop}`}>{phone.stop}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
