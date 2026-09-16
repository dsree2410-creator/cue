import { describe, expect, it } from "vitest";
import { apkFileNameFor, apkObjectKeyFor, downloadLinkFor, formatBytes } from "./format.ts";

describe("formatBytes", () => {
  it("matches the design's example (38.4 MB)", () => {
    expect(formatBytes(38.4 * 1024 * 1024)).toBe("38.4 MB");
  });

  it("renders bytes with no decimals", () => {
    expect(formatBytes(512)).toBe("512 B");
  });

  it("renders whole megabytes without a trailing .0 mismatch", () => {
    expect(formatBytes(10 * 1024 * 1024)).toBe("10.0 MB");
  });

  it("handles zero", () => {
    expect(formatBytes(0)).toBe("0 B");
  });
});

describe("apkFileNameFor / apkObjectKeyFor / downloadLinkFor", () => {
  it("builds the cue-<name>-<code>.apk pattern", () => {
    expect(apkFileNameFor("2.4.0", 240)).toBe("cue-2.4.0-240.apk");
  });

  it("builds the immutable object key pattern", () => {
    expect(apkObjectKeyFor("2.4.0", 240)).toBe("android/releases/240/cue-2.4.0-240.apk");
  });

  it("builds the public download link shown in the design", () => {
    expect(downloadLinkFor("2.4.0", 240)).toBe("https://releases.cue.app/android/cue-2.4.0-240.apk");
  });
});
