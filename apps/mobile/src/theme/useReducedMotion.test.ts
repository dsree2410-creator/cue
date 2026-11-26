import { AccessibilityInfo } from "react-native";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { useReducedMotion } from "./useReducedMotion.ts";

describe("useReducedMotion", () => {
  afterEach(() => jest.restoreAllMocks());

  it("reflects the platform's reduce-motion setting once resolved", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const { result } = await renderHook(() => useReducedMotion());
    await waitFor(() => expect(result.current).toBe(true));
  });

  it("defaults to false before the setting resolves", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const { result } = await renderHook(() => useReducedMotion());
    expect(result.current).toBe(false);
  });

  it("updates when the setting changes while mounted", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    let changeListener: ((value: boolean) => void) | undefined;
    const mockAddEventListener = (_event: string, cb: (value: boolean) => void) => {
      changeListener = cb;
      return { remove: () => {} };
    };
    jest.spyOn(AccessibilityInfo, "addEventListener").mockImplementation(mockAddEventListener as unknown as typeof AccessibilityInfo.addEventListener);

    const { result } = await renderHook(() => useReducedMotion());
    await waitFor(() => expect(result.current).toBe(false));

    await act(async () => changeListener?.(true));
    await waitFor(() => expect(result.current).toBe(true));
  });
});
