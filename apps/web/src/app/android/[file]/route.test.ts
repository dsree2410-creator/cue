import { beforeEach, describe, expect, it } from "vitest";
import { GET } from "./route";
import { __mockBackend } from "@/lib/api";
import { MOCK_PASSWORD } from "@/lib/api/mock/fixtures";

beforeEach(() => {
  __mockBackend.__reset();
});

function requestFor(file: string, search = ""): Request {
  return new Request(`http://localhost:3000/android/${file}${search}`);
}

describe("GET /android/[file] (W18)", () => {
  it("redirects latest.apk to the current release's mock asset, no-store", async () => {
    const res = await GET(requestFor("latest.apk"), { params: Promise.resolve({ file: "latest.apk" }) });
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("http://localhost:3000/android/mock-asset/cue-2.4.0-240.apk");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("redirects a correctly-named specific version to its own mock asset", async () => {
    const res = await GET(requestFor("cue-2.3.0-230.apk"), { params: Promise.resolve({ file: "cue-2.3.0-230.apk" }) });
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("http://localhost:3000/android/mock-asset/cue-2.3.0-230.apk");
  });

  it("404s when the name doesn't match the real version_name for that version_code", async () => {
    const file = "cue-9.9.9-230.apk";
    const res = await GET(requestFor(file), { params: Promise.resolve({ file }) });
    expect(res.status).toBe(404);
  });

  it("404s for an archived release's version_code", async () => {
    const file = "cue-2.1.0-210.apk";
    const res = await GET(requestFor(file), { params: Promise.resolve({ file }) });
    expect(res.status).toBe(404);
  });

  it("404s for a filename that doesn't match the strict pattern at all", async () => {
    const file = "../../etc/passwd";
    const res = await GET(requestFor(encodeURIComponent(file)), { params: Promise.resolve({ file }) });
    expect(res.status).toBe(404);
  });

  it("records a download for each redirect, with or without an explicit source", async () => {
    await __mockBackend.signInWithPassword("amara@cue.app", MOCK_PASSWORD);
    const before = (await __mockBackend.dashboardMetrics()).downloads.total;

    await GET(requestFor("latest.apk"), { params: Promise.resolve({ file: "latest.apk" }) });
    await GET(requestFor("latest.apk", "?source=in_app"), { params: Promise.resolve({ file: "latest.apk" }) });

    const after = (await __mockBackend.dashboardMetrics()).downloads.total;
    expect(after).toBe(before + 2);
  });
});
