import "server-only";
import { revalidatePath } from "next/cache";

/** Call this after any admin mutation that changes what the public
 * download section shows (publish, archive, restore — Tasks 43/44's
 * release-management actions). The homepage also self-heals via
 * `(site)/page.tsx`'s `revalidate = 60` even if this is never called, but
 * an admin publishing a release shouldn't have to wait up to a minute to
 * see the website reflect it. */
export function revalidateReleaseDownload(): void {
  revalidatePath("/");
}
