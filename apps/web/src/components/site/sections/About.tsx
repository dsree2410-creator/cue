import { siteCopy } from "@/copy/site";
import { RouteDrawing, WalkingDrawing } from "@/components/site/Drawings";
import styles from "./About.module.css";

export function About() {
  const { about } = siteCopy;
  return (
    <section id="about" className={styles.about}>
      <div className={styles.layout}>
        <div className={styles.inner}>
          <span className={styles.overline}>{about.overline}</span>
          <h2 className={styles.title}>{about.title}</h2>
          <p className={styles.body}>{about.body}</p>
        </div>
        <div className={styles.drawings} aria-hidden="true">
          <WalkingDrawing size={150} />
          <RouteDrawing size={110} color="#A9D2D8" />
        </div>
      </div>
    </section>
  );
}
