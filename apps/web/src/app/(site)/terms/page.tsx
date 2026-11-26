import type { Metadata } from "next";
import { siteCopy } from "@/copy/site";
import styles from "../privacy/page.module.css";

export const metadata: Metadata = {
  title: "Terms & Conditions — Cue",
};

/** W5: no legal copy exists yet — see PrivacyPage's comment. */
export default function TermsPage() {
  return (
    <div className={styles.legal}>
      <h1 className={styles.title}>Terms &amp; Conditions</h1>
      <p className={styles.body}>
        Our terms and conditions are being prepared. In the meantime, if you have questions,
        contact us at <a href={`mailto:${siteCopy.footer.contactEmail}`}>{siteCopy.footer.contactEmail}</a>.
      </p>
    </div>
  );
}
