import { NextResponse } from "next/server";

const ALLOWED_FILE_PATTERN = /^(?:cue-\d+\.\d+\.\d+-\d+\.apk|latest\.apk)$/;

/** W1: no R2 credentials exist in this phase, so `/android/[file]` (the
 * public download route) can't redirect to a real presigned R2 object.
 * This serves a clearly-labelled placeholder instead, so the full
 * redirect chain — filename validation, release resolution, 302, then an
 * actual downloadable response — is genuinely exercisable end to end in
 * development and tests. Never reachable except via that redirect (see
 * MockAdminBackend.getDownloadUrl()'s `url` field), and never linked from
 * anywhere a user would find it directly (robots.ts disallows all of
 * `/android/`). Not present once a real backend replaces the mock adapter.
 *
 * Named `mock-asset`, not `_mock-asset` — Next.js treats an underscore-
 * prefixed folder as a private, unrouted colocation folder, which silently
 * dropped this route entirely from the production build (caught by
 * `pnpm build`'s route list, which never listed it). */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }): Promise<NextResponse> {
  const { file } = await params;
  if (!ALLOWED_FILE_PATTERN.test(file)) {
    return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const body = new TextEncoder().encode(
    "This is a Cue Phase 3 development placeholder, not a real Android build.\n\n" +
      "No Cloudflare R2 credentials exist in this phase (docs/decisions.md, W1). Once a real " +
      "backend is connected, production downloads will serve a genuine signed APK from R2 " +
      `instead. This file exists only so the /android/${file} redirect chain can be tested.\n`,
  );

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.android.package-archive",
      "Content-Disposition": `attachment; filename="${file}"`,
      "Content-Length": String(body.byteLength),
      "Cache-Control": "no-store",
    },
  });
}
