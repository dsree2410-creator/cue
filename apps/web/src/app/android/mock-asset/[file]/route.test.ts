import { describe, expect, it } from "vitest";
import { GET } from "./route";

function requestFor(file: string): Request {
  return new Request(`http://localhost:3000/android/mock-asset/${file}`);
}

describe("GET /android/mock-asset/[file]", () => {
  it("serves a downloadable placeholder for a validly-named file", async () => {
    const file = "cue-2.4.0-240.apk";
    const res = await GET(requestFor(file), { params: Promise.resolve({ file }) });
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/vnd.android.package-archive");
    expect(res.headers.get("Content-Disposition")).toBe(`attachment; filename="${file}"`);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = await res.text();
    expect(body).toMatch(/placeholder/i);
  });

  it("serves latest.apk too", async () => {
    const res = await GET(requestFor("latest.apk"), { params: Promise.resolve({ file: "latest.apk" }) });
    expect(res.status).toBe(200);
  });

  it("404s for a filename outside the strict allow-list", async () => {
    const file = "../../etc/passwd";
    const res = await GET(requestFor(encodeURIComponent(file)), { params: Promise.resolve({ file }) });
    expect(res.status).toBe(404);
  });
});
