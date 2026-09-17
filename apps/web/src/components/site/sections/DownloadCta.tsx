import { apkFileNameFor, formatBytes } from "@cue/shared";
import { publicApi } from "@/lib/api";
import { siteCopy } from "@/copy/site";
import styles from "./DownloadCta.module.css";

/** Ported from Cue Website.dc.html's closing download section.
 *
 * W6: the design has no state for "no release has been published yet".
 * When `getLatestRelease()` returns null, the download button is replaced
 * with `siteCopy.download.unavailable` instead of linking to a file that
 * doesn't exist. */
export async function DownloadCta() {
  const { download } = siteCopy;
  const release = await publicApi.getLatestRelease();

  return (
    <section id="download" className={styles.download}>
      <div className={styles.inner}>
        <h2 className={styles.title}>{download.title}</h2>
        <p className={styles.body}>{download.body}</p>
        {release ? (
          <a href={`/android/${apkFileNameFor(release.version_name, release.version_code)}`} className={styles.cta}>
            {download.cta}
          </a>
        ) : (
          <p className={styles.unavailable}>{download.unavailable}</p>
        )}
        <span className={styles.badge}>
          {download.badge}
          {release ? ` · ${formatBytes(release.apk_size_bytes)}` : ""}
        </span>
        <p className={styles.finePrint}>{download.finePrint}</p>
      </div>
    </section>
  );
}
