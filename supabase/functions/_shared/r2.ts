// Cloudflare R2 access via aws4fetch (see docs/decisions.md for why): a
// small, dependency-free SigV4 signer built on the Web-standard fetch API,
// so it runs unmodified in Deno's Edge Function runtime — unlike the full
// @aws-sdk/* packages, which assume Node built-ins.
import { AwsClient } from "aws4fetch";
import { sha256 } from "js-sha256";
import { HttpError } from "./errors.ts";

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new HttpError(500, "misconfigured", `Missing required environment variable: ${name}`);
  return v;
}

function r2Client(): { client: AwsClient; endpoint: string; bucket: string } {
  const accountId = env("R2_ACCOUNT_ID");
  const client = new AwsClient({
    accessKeyId: env("R2_ACCESS_KEY_ID"),
    secretAccessKey: env("R2_SECRET_ACCESS_KEY"),
    service: "s3",
    region: "auto",
  });
  const endpoint = Deno.env.get("R2_ENDPOINT") ?? `https://${accountId}.r2.cloudflarestorage.com`;
  const bucket = env("R2_BUCKET_NAME");
  return { client, endpoint, bucket };
}

const UPLOAD_URL_TTL_SECONDS = 15 * 60; // ~15 minutes (Section 7.2)
const DOWNLOAD_URL_TTL_SECONDS = 5 * 60; // ~5 minutes (Section 7.2)

export async function presignUpload(objectKey: string, contentLength: number): Promise<string> {
  const { client, endpoint, bucket } = r2Client();
  const url = new URL(`${endpoint}/${bucket}/${objectKey}`);
  url.searchParams.set("X-Amz-Expires", String(UPLOAD_URL_TTL_SECONDS));

  const signed = await client.sign(
    new Request(url, {
      method: "PUT",
      headers: { "content-length": String(contentLength) },
    }),
    { aws: { signQuery: true } },
  );
  return signed.url;
}

export async function presignDownload(objectKey: string, fileName: string): Promise<string> {
  const { client, endpoint, bucket } = r2Client();
  const url = new URL(`${endpoint}/${bucket}/${objectKey}`);
  url.searchParams.set("X-Amz-Expires", String(DOWNLOAD_URL_TTL_SECONDS));
  url.searchParams.set("response-content-disposition", `attachment; filename="${fileName}"`);

  const signed = await client.sign(new Request(url, { method: "GET" }), { aws: { signQuery: true } });
  return signed.url;
}

export interface R2ObjectInfo {
  exists: boolean;
  sizeBytes?: number;
}

export async function headObject(objectKey: string): Promise<R2ObjectInfo> {
  const { client, endpoint, bucket } = r2Client();
  const url = `${endpoint}/${bucket}/${objectKey}`;
  const res = await client.fetch(url, { method: "HEAD" });
  if (res.status === 404) return { exists: false };
  if (!res.ok) throw new HttpError(502, "r2_error", "Could not verify the uploaded file.");
  const len = res.headers.get("content-length");
  return { exists: true, sizeBytes: len ? Number(len) : undefined };
}

// Reads only the first 4 bytes to confirm a ZIP/APK local-file-header
// signature ("PK\x03\x04") without downloading the whole object.
export async function readsAsApkSignature(objectKey: string): Promise<boolean> {
  const { client, endpoint, bucket } = r2Client();
  const url = `${endpoint}/${bucket}/${objectKey}`;
  const res = await client.fetch(url, { method: "GET", headers: { Range: "bytes=0-3" } });
  if (!res.ok && res.status !== 206) return false;
  const buf = new Uint8Array(await res.arrayBuffer());
  return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
}

// Streams the object through an incremental SHA-256 hasher (js-sha256) so a
// 200MB APK is never fully buffered in memory — only one chunk at a time,
// plus the hasher's small fixed internal state. The Web Crypto
// `crypto.subtle.digest` API has no incremental/streaming mode, which is
// why this uses a pure-JS hasher instead.
export async function computeSha256(objectKey: string): Promise<string | null> {
  const { client, endpoint, bucket } = r2Client();
  const url = `${endpoint}/${bucket}/${objectKey}`;
  const res = await client.fetch(url, { method: "GET" });
  if (!res.ok || !res.body) return null;

  const hasher = sha256.create();
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    hasher.update(value);
  }
  return hasher.hex();
}
