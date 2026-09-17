import { Icon } from "@/components/ds";
import { siteCopy } from "@/copy/site";
import styles from "./Features.module.css";

function ObstacleVisual() {
  return (
    <div className={`${styles.visual} ${styles.obstacleVisual}`} aria-hidden="true">
      <div className={styles.obstacleBars}>
        <span className={styles.obstacleBar} style={{ width: "56px", background: "rgba(255,255,255,0.7)" }} />
        <span className={styles.obstacleBar} style={{ width: "36px", background: "rgba(255,255,255,0.4)" }} />
      </div>
      <span className={styles.obstacleChip}>
        <Icon name="triangle-alert" size={16} />
        2m ahead
      </span>
    </div>
  );
}

function VoiceVisual() {
  const heights = [10, 18, 26, 16, 22, 12, 20];
  return (
    <div className={`${styles.visual} ${styles.voiceVisual}`} aria-hidden="true">
      <div className={styles.waveform}>
        {heights.map((h, i) => (
          <span key={i} className={styles.waveformBar} style={{ height: `${h}px`, background: "rgba(255,255,255,0.85)" }} />
        ))}
      </div>
      <span className={styles.voiceQuote}>&ldquo;Chair detected, 2 meters ahead.&rdquo;</span>
    </div>
  );
}

function LocationVisual() {
  const stops = ["Home", "Main Street", "Bus Stop"];
  return (
    <div className={`${styles.visual} ${styles.locationVisual}`} aria-hidden="true">
      <div className={styles.locationHeading}>
        <Icon name="navigation" size={18} color="var(--cue-teal)" />
        Current route
      </div>
      <div className={styles.locationList}>
        {stops.map((stop) => (
          <div key={stop} className={styles.locationRow}>
            <span className={styles.locationDot} style={{ background: "var(--cue-teal)" }} />
            {stop}
          </div>
        ))}
      </div>
    </div>
  );
}

function CurrencyVisual() {
  return (
    <div className={`${styles.visual} ${styles.currencyVisual}`} aria-hidden="true">
      <span className={styles.currencySwatch} />
      <div className={styles.currencyText}>
        <span className={styles.currencyAmount}>500 LKR</span>
        <span className={styles.currencyQuote}>&ldquo;Five hundred rupees.&rdquo;</span>
      </div>
    </div>
  );
}

const visuals = {
  "scan-eye": ObstacleVisual,
  "volume-2": VoiceVisual,
  "map-pin": LocationVisual,
  banknote: CurrencyVisual,
} as const;

export function Features() {
  const { features } = siteCopy;
  return (
    <section id="features" className={styles.features}>
      <div className={styles.inner}>
        <h2 className={styles.title}>{features.title}</h2>
        <div className={styles.grid}>
          {features.cards.map((card) => {
            const Visual = visuals[card.icon];
            return (
              <article key={card.title} className={styles.card}>
                <span className={styles.iconDisc} style={{ background: card.iconBg }}>
                  <Icon name={card.icon} size={28} color={card.iconColor} />
                </span>
                <h3 className={styles.cardTitle}>{card.title}</h3>
                <p className={styles.cardBody}>{card.body}</p>
                <Visual />
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
