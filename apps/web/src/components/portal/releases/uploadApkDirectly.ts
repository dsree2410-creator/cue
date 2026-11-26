/** Phase 4 (A4): the real production upload path — the BROWSER PUTs the
 * APK straight to the presigned R2/MinIO URL, never through this Next.js
 * server (Task 44's FormData-through-a-Server-Action approach was an
 * explicit mock-era workaround that must not ship — see next.config.ts's
 * own comment on the body-size limit it let revert). Plain client code,
 * no "use server"/"server-only" imports anywhere near it.
 *
 * Uses XMLHttpRequest, not fetch: fetch's Request body has no standard,
 * widely-supported upload-progress event, while XHR's `upload.onprogress`
 * has worked in every real browser for over a decade — exactly what a
 * 200MB upload needs to show real progress. */
export function uploadApkDirectly(
  uploadUrl: string,
  file: File,
  onProgress?: (sentBytes: number, totalBytes: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    function onAbort() {
      xhr.abort();
    }
    signal?.addEventListener("abort", onAbort);

    function cleanup() {
      signal?.removeEventListener("abort", onAbort);
    }

    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded, e.total);
    });

    xhr.addEventListener("load", () => {
      cleanup();
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(file.size, file.size);
        resolve();
      } else {
        reject(new Error(`Upload failed (HTTP ${xhr.status}). Try again.`));
      }
    });

    xhr.addEventListener("error", () => {
      cleanup();
      reject(new Error("Upload failed — check your connection and try again."));
    });

    xhr.addEventListener("abort", () => {
      cleanup();
      reject(new DOMException("Upload cancelled.", "AbortError"));
    });

    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", "application/vnd.android.package-archive");
    xhr.send(file);
  });
}
