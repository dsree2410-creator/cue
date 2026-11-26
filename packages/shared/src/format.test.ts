import { describe, expect, it } from "vitest";
import {
  apkFileNameFor,
  apkObjectKeyFor,
  downloadLinkFor,
  formatBytes,
  formatCount,
  formatDate,
  formatDateTime,
  formatMonthToDateRange,
  formatRelativeDay,
  formatTime,
} from "./format.ts";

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

describe("formatDate / formatTime / formatDateTime (Asia/Kolkata, W17)", () => {
  it("matches the design's date sample exactly", () => {
    // 08:50 UTC = 14:20 IST (UTC+5:30)
    expect(formatDate("2026-09-12T08:50:00Z")).toBe("12 Sep 2026");
  });

  it("never renders the locale-dependent 'Sept' some ICU locales use", () => {
    expect(formatDate("2026-09-01T00:00:00Z")).toContain("Sep ");
    expect(formatDate("2026-09-01T00:00:00Z")).not.toContain("Sept");
  });

  it("matches the design's time sample exactly", () => {
    expect(formatTime("2026-09-12T08:50:00Z")).toBe("14:20");
  });

  it("matches the design's combined sample exactly", () => {
    expect(formatDateTime("2026-09-12T08:50:00Z")).toBe("12 Sep 2026, 14:20");
  });

  it("converts across the UTC/IST day boundary correctly", () => {
    // 19:00 UTC on the 11th is 00:30 IST on the 12th.
    expect(formatDate("2026-09-11T19:00:00Z")).toBe("12 Sep 2026");
  });
});

describe("formatRelativeDay (W17)", () => {
  const now = new Date("2026-09-12T08:50:00Z"); // 14:20 IST, 12 Sep 2026

  it("returns '—' for null (never active)", () => {
    expect(formatRelativeDay(null, now)).toBe("—");
  });

  it("labels the same Kolkata calendar day as 'Today'", () => {
    expect(formatRelativeDay("2026-09-12T03:24:00Z", now)).toBe("Today, 08:54");
  });

  it("labels the previous Kolkata calendar day as 'Yesterday'", () => {
    expect(formatRelativeDay("2026-09-11T13:35:00Z", now)).toBe("Yesterday, 19:05");
  });

  it("falls back to a plain date once older than yesterday", () => {
    expect(formatRelativeDay("2026-09-04T00:00:00Z", now)).toBe("04 Sep 2026");
  });
});

describe("formatCount", () => {
  it("groups thousands the way the design sample does", () => {
    expect(formatCount(18406)).toBe("18,406");
    expect(formatCount(0)).toBe("0");
  });
});

describe("formatMonthToDateRange", () => {
  it("matches the design's sample exactly, with an unpadded start day", () => {
    expect(formatMonthToDateRange("2026-09-12T08:50:00Z")).toBe("1–12 Sep 2026");
  });

  it("uses the 'as of' day unpadded too", () => {
    expect(formatMonthToDateRange("2026-09-05T08:50:00Z")).toBe("1–5 Sep 2026");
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
    expect(downloadLinkFor("2.4.0", 240)).toBe("https://cue-navigation.netlify.app/android/cue-2.4.0-240.apk");
  });
});
