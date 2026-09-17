import { siteCopy } from "@/copy/site";
import styles from "./HowItWorks.module.css";

export function HowItWorks() {
  const { howItWorks } = siteCopy;
  return (
    <section id="how" className={styles.howItWorks}>
      <div className={styles.inner}>
        <h2 className={styles.title}>{howItWorks.title}</h2>
        <ol className={styles.steps}>
          {howItWorks.steps.map((step) => (
            <li key={step.title} className={styles.step}>
              <span className={styles.stepNumber} aria-hidden="true" />
              <h3 className={styles.stepTitle}>{step.title}</h3>
              <p className={styles.stepBody}>{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
