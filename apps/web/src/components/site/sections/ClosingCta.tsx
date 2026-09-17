import { siteCopy } from "@/copy/site";
import styles from "./ClosingCta.module.css";

export function ClosingCta() {
  const { closingCta } = siteCopy;
  return (
    <section className={styles.closingCta}>
      <div className={styles.inner}>
        <h2 className={styles.title}>{closingCta.title}</h2>
        <p className={styles.body}>{closingCta.body}</p>
        <a href="#download" className={styles.cta}>
          {closingCta.cta}
        </a>
      </div>
    </section>
  );
}
