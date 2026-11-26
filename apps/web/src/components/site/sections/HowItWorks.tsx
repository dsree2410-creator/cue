import { siteCopy } from "@/copy/site";
import { GlassesDrawing, SpeakingDrawing, SpotDrawing, WalkingDrawing } from "@/components/site/Drawings";
import styles from "./HowItWorks.module.css";

/** One line drawing per step, in order: put on the glasses, the camera spots
 * an obstacle, Cue speaks, you walk on. */
const STEP_DRAWINGS = [GlassesDrawing, SpotDrawing, SpeakingDrawing, WalkingDrawing];

export function HowItWorks() {
  const { howItWorks } = siteCopy;
  return (
    <section id="how" className={styles.howItWorks}>
      <div className={styles.inner}>
        <h2 className={styles.title}>{howItWorks.title}</h2>
        <ol className={styles.steps}>
          {howItWorks.steps.map((step, i) => {
            const Drawing = STEP_DRAWINGS[i % STEP_DRAWINGS.length]!;
            return (
            <li key={step.title} className={styles.step}>
              <div className={styles.stepTop}>
                <span className={styles.stepNumber} aria-hidden="true" />
                <Drawing size={72} color="#A9D2D8" className={styles.stepDrawing} />
              </div>
              <h3 className={styles.stepTitle}>{step.title}</h3>
              <p className={styles.stepBody}>{step.body}</p>
            </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
