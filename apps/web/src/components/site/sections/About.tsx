import { siteCopy } from "@/copy/site";
import styles from "./About.module.css";

export function About() {
  const { about } = siteCopy;
  return (
    <section id="about" className={styles.about}>
      <div className={styles.inner}>
        <span className={styles.overline}>{about.overline}</span>
        <h2 className={styles.title}>{about.title}</h2>
        <p className={styles.body}>{about.body}</p>
      </div>
    </section>
  );
}
