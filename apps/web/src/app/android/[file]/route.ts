import { NextResponse } from "next/server";
import { publicApi } from "@/lib/api";
import type { DownloadSource } from "@/lib/api";

const NAMED_FILE_PATTERN = /^cue-(\d+\.\d+\.\d+)-(\d+)\.apk$/;
const SOURCES: readonly DownloadSource[] = ["website", "in_app", "admin_link"];

function notFound(): NextResponse {
  return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
}

function isDownloadSource(value: string | null): value is DownloadSource {
  return SOURCES.includes(value as DownloadSource);
}

/** W18: `/android/cue-<name>-<code>.apk` and `/android/latest.apk`.
 *
 * Validates the filename strictly, resolves the release server-side
 * against MockAdminBackend.getDownloadUrl() (which mirrors the
 * release-download Edge Function's own contract exactly — published
 * releases only, records a download, never returns an object key), and
 * rejects a URL that names one release but resolves another (a stale link
 * whose version_code was reused, or a name/code pair that was never a real
 * release together) before ever redirecting. */
export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }): Promise<NextResponse> {
  const { file } = await params;
  const url = new URL(request.url);
  const sourceParam = url.searchParams.get("source");
  const source: DownloadSource = isDownloadSource(sourceParam) ? sourceParam : "website";

  const resolution =
    file === "latest.apk"
      ? await publicApi.getDownloadUrl("latest", source)
      : await (async () => {
          const match = NAMED_FILE_PATTERN.exec(file);
          if (!match) return null;
          const [, versionName, versionCodeText] = match;
          const versionCode = Number(versionCodeText);
          const result = await publicApi.getDownloadUrl(versionCode, source);
          if (!result) return null;
          const matchesRequestedFile = result.version_name === versionName && result.version_code === versionCode && result.apk_file_name === file;
          return matchesRequestedFile ? result : null;
        })();

  if (!resolution) return notFound();

  return NextResponse.redirect(new URL(resolution.url, request.url), {
    status: 302,
    headers: { "Cache-Control": "no-store" },
  });
}
