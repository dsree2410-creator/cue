import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import AimScreen from "./aim.tsx";
import HomeScreen from "./home.tsx";
import { readSetupComplete } from "@/navigation/setupGate.ts";
import { setupCopy } from "@/copy/index.ts";
import type { Reading } from "@/services/perception/textReading.ts";

// The real reader needs the phone's camera and ML Kit. This stands in for
// it: the aim step shows whatever the reading really returned — nothing
// made up.
const mockReadNow = jest.fn();
let mockLastReading: Reading | null = null;
jest.mock("@/features/reading/TextReadingProvider.tsx", () => {
  const actual = jest.requireActual("@/features/reading/TextReadingProvider.tsx");
  return {
    ...actual,
    useTextReading: () => ({ ...actual.useTextReading(), status: { kind: "idle" }, lastReading: mockLastReading, readNow: mockReadNow }),
  };
});

function renderAim() {
  return renderRoute({ aim: AimScreen, home: HomeScreen }, { initialUrl: "/aim" });
}

describe("AimScreen (a real reading, no sample text)", () => {
  beforeEach(() => {
    mockReadNow.mockReset();
    mockLastReading = null;
  });

  it("prompts to read before anything has been read", async () => {
    await renderAim();
    expect(screen.getByText("Point the camera at a sign or a page.")).toBeTruthy();
    expect(screen.getByText("Read what I see")).toBeTruthy();
  });

  it("reads with the camera and shows what was really read", async () => {
    mockReadNow.mockImplementation(async () => {
      mockLastReading = { lines: [{ text: "EXIT", language: "english" }] };
    });
    await renderAim();
    await fireEvent.press(screen.getByText("Read what I see"));
    expect(mockReadNow).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByText('"EXIT"')).toBeTruthy());
  });

  it("says plainly when no text was found, and still lets setup continue", async () => {
    mockReadNow.mockResolvedValue(undefined);
    const utils = await renderAim();
    await fireEvent.press(screen.getByText("Read what I see"));
    await waitFor(() => expect(screen.getByText(setupCopy.aimNothing)).toBeTruthy());
    await fireEvent.press(screen.getByText("Continue"));
    // The reading step is the last one: Continue finishes setup.
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
    expect(await readSetupComplete()).toBe(true);
  });
});
