// Security audit (2026-11-26): the updater must not install a file that
// isn't the published APK.
const mockHash = jest.fn<Promise<string>, [string]>();
const mockDelete = jest.fn();

jest.mock("expo", () => ({ requireOptionalNativeModule: () => ({ sha256: (uri: string) => mockHash(uri) }) }));
jest.mock("expo-file-system", () => {
  class File {
    uri = "file:///cache/cue-update.apk";
    exists = true;
    size = 1000;
    delete = mockDelete;
    static downloadFileAsync = jest.fn(async () => new File());
  }
  return { File, Paths: { cache: "/cache", availableDiskSpace: 10_000_000 } };
});

import { DeviceApkDownloader } from "./apkDownloader";

const HASH = "a".repeat(64);

beforeEach(() => {
  mockHash.mockReset();
  mockDelete.mockReset();
});

it("returns the file when its SHA-256 matches the release", async () => {
  mockHash.mockResolvedValue(HASH);
  await expect(new DeviceApkDownloader().download("https://x/a.apk", { expectedSizeBytes: 1000, expectedSha256: HASH.toUpperCase() })).resolves.toEqual({
    localUri: "file:///cache/cue-update.apk",
  });
  expect(mockDelete).not.toHaveBeenCalled();
});

it("deletes the file and fails when the SHA-256 differs", async () => {
  mockHash.mockResolvedValue("b".repeat(64));
  await expect(new DeviceApkDownloader().download("https://x/a.apk", { expectedSizeBytes: 1000, expectedSha256: HASH })).rejects.toThrow("checksum_mismatch");
  expect(mockDelete).toHaveBeenCalled();
});

it("skips the check for a release with no recorded hash", async () => {
  await expect(new DeviceApkDownloader().download("https://x/a.apk", { expectedSizeBytes: 1000, expectedSha256: null })).resolves.toBeTruthy();
  expect(mockHash).not.toHaveBeenCalled();
});
