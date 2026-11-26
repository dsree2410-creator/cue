import { redirectSystemPath } from "./+native-intent";

describe("links from outside the app (release build)", () => {
  const dev = (globalThis as { __DEV__?: boolean }).__DEV__;
  beforeAll(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
  });
  afterAll(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
  });

  it("opens the start screen instead of the linked screen when Cue starts from a link", () => {
    expect(redirectSystemPath({ path: "cue://sos?reason=low-vision", initial: true })).toBe("/");
    expect(redirectSystemPath({ path: "cue://guiding?placeId=x", initial: true })).toBe("/");
  });

  it("ignores links while Cue is running", () => {
    expect(redirectSystemPath({ path: "cue://sos?reason=low-vision", initial: false })).toBeNull();
  });
});
