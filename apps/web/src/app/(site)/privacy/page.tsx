import type { Metadata } from "next";
import { siteCopy } from "@/copy/site";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Privacy Policy — Cue",
};

/** W5: no legal copy exists yet. This renders client-supplied Markdown in
 * the site's typography once it arrives (LAUNCH BLOCKER — see
 * docs/phase-3-report.md); until then it states that plainly instead of
 * shipping placeholder legal text. */
export default function PrivacyPage() {
  return (
    <div className={styles.legal}>
      <h1 className={styles.title}>Privacy Policy</h1>
      <p className={styles.body}>
        Our privacy policy is being prepared. In the meantime, if you have questions about how Cue
        handles your data, contact us at{" "}
        <a href={`mailto:${siteCopy.footer.contactEmail}`}>{siteCopy.footer.contactEmail}</a>.
      </p>
    </div>
  );
}
