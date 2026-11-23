import { act, screen, waitFor, fireEvent, within } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import GuidingScreen from "./guiding.tsx";
import HomeScreen from "./home.tsx";
import SosScreen from "./sos.tsx";
import { resetLowVisionSnooze, snoozeLowVisionWarnings } from "@/services/perception/visibility.ts";
import { activityLog } from "@/state/activityLog.ts";
import { services } from "@/services/container.ts";
import { mainCopy } from "@/copy/index.ts";
import { SpeechController } from "@/speech/SpeechController.ts";
import type { ObstacleCameraProps } from "@/features/guiding/ObstacleCamera.tsx";
import { toSeenObjects } from "@/services/perception/obstacles.ts";
import { routeCopy } from "@/services/navigation/routeSpeech.ts";
import { offset } from "@/services/navigation/geo.ts";
import type { PositionFix } from "@/services/contracts/device.ts";

// The real ObstacleCamera needs a phone (camera + on-device model). This
// stands in for it so the Guiding screen's camera mode can be exercised:
// tests drive its callbacks exactly as the real capture loop would.
let cameraProps: ObstacleCameraProps | null = null;
jest.mock("@/features/guiding/loadObstacleCamera.ts", () => ({
  loadObstacleCamera: () =>
    function FakeObstacleCamera(props: ObstacleCameraProps) {
      cameraProps = props;
      return null;
    },
}));

function renderGuiding() {
  return renderRoute({ guiding: GuidingScreen, home: HomeScreen }, { initialUrl: "/guiding?placeId=home" });
}

function fireAccessibilityAction(actionName: string) {
  return fireEvent(screen.getByTestId("guiding-gesture-area"), "accessibilityAction", { nativeEvent: { actionName } });
}

describe("GuidingScreen with the real camera", () => {
  beforeEach(() => {
    cameraProps = null;
    jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("granted");
  });
  afterEach(() => {
    activityLog.__reset();
    jest.restoreAllMocks();
  });

  it("uses the camera", async () => {
    await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    // Location permission is off in tests by default: no directions, said plainly.
    await waitFor(() => expect(screen.getByText(routeCopy.locationDenied)).toBeTruthy());
  });

  it("gives real walking directions from GPS (navigation step A)", async () => {
    jest.spyOn(services.permissions, "getLocationStatus").mockResolvedValue("granted");
    let sendFix: ((fix: PositionFix) => void) | null = null;
    jest.spyOn(services.locationProvider, "watchPosition").mockImplementation(async (onFix) => {
      sendFix = onFix;
      return () => {};
    });
    jest.spyOn(services.locationProvider, "watchHeading").mockResolvedValue(() => {});
    // Home is in the mock places at 12.9254, 77.5931: start 300 m south of it.
    const home = { latitude: 12.9254, longitude: 77.5931 };
    const start = offset(home, 180, 300);
    const routeSpy = jest.spyOn(services.walkingRouter, "getWalkingRoute").mockResolvedValue({
      distanceMeters: 300,
      durationSeconds: 240,
      warnings: [],
      steps: [{ instruction: "Head north on 11th Main Road", maneuver: "DEPART", distanceMeters: 300, path: [start, home] }],
    });
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    await renderGuiding();
    await waitFor(() => expect(sendFix).not.toBeNull());
    await act(async () => sendFix!({ ...start, accuracyMeters: 6 }));
    expect(routeSpy).toHaveBeenCalledWith(expect.objectContaining(start), expect.objectContaining({ ...home, label: "Home" }));
    // Name and address, then the route service's own time, distance and first instruction.
    const intro =
      "You're navigating to Home, Jayanagar 4th Block. It's about 4 minutes away, about 300 metres on foot. Head north on 11th Main Road. Home is about 300 metres ahead.";
    await waitFor(() => expect(screen.getByText(intro)).toBeTruthy());
    expect(speakSpy).toHaveBeenCalledWith(intro, expect.anything());
    expect(screen.getByText("300 metres · 4 minutes")).toBeTruthy();

    // Repeat on a route says where things stand.
    await fireEvent.press(screen.getByText("Repeat"));
    expect(speakSpy).toHaveBeenLastCalledWith("300 metres to Home. Continue to the destination.", expect.anything());

    // Walk to the door.
    await act(async () => sendFix!({ ...offset(home, 180, 5), accuracyMeters: 6 }));
    expect(screen.getByText(routeCopy.arrived("Home"))).toBeTruthy();
  });

  it("obstacles first (2026-11-23): even a side obstacle near a turn is spoken before it, and the turn is said again", async () => {
    jest.spyOn(services.permissions, "getLocationStatus").mockResolvedValue("granted");
    let sendFix: ((fix: PositionFix) => void) | null = null;
    jest.spyOn(services.locationProvider, "watchPosition").mockImplementation(async (onFix) => {
      sendFix = onFix;
      return () => {};
    });
    jest.spyOn(services.locationProvider, "watchHeading").mockResolvedValue(() => {});
    const home = { latitude: 12.9254, longitude: 77.5931 };
    const corner = offset(home, 270, 100);
    const start = offset(corner, 180, 200);
    jest.spyOn(services.walkingRouter, "getWalkingRoute").mockResolvedValue({
      distanceMeters: 300,
      durationSeconds: 240,
      warnings: [],
      steps: [
        { instruction: "Head north on 11th Main Road", maneuver: "DEPART", distanceMeters: 200, path: [start, corner] },
        { instruction: "Turn right onto 30th Cross Road", maneuver: "TURN_RIGHT", distanceMeters: 100, path: [corner, home] },
      ],
    });
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    const alertSpy = jest.spyOn(SpeechController.prototype, "speakAlert");
    await renderGuiding();
    await waitFor(() => expect(sendFix).not.toBeNull());
    await act(async () => sendFix!({ ...start, accuracyMeters: 5 }));
    await waitFor(() => expect(screen.getByText(/^You're navigating to Home/)).toBeTruthy());

    // 30 m before the corner: the turn is announced (as a turn).
    await act(async () => sendFix!({ ...offset(corner, 180, 30), accuracyMeters: 5 }));
    const turn = "In 30 metres, turn right onto 30th Cross Road.";
    expect(speakSpy).toHaveBeenCalledWith(turn, expect.objectContaining({ priority: "turn" }));

    // A bench off to the side: no longer held back for the turn — spoken first, ahead of directions.
    await act(async () =>
      cameraProps!.onObstacle({ kind: "obstacle", label: "Bench", direction: "left", guidance: { kind: "beside", distanceFeet: 6 } }),
    );
    expect(screen.getByText("Bench on your left, about six feet away.")).toBeTruthy();
    expect(alertSpy).toHaveBeenCalledWith(expect.objectContaining({ title: expect.any(String) }), "normal", { critical: false, priority: "danger" });

    // A pole right ahead, 5 feet: critical — also spoken before directions.
    await act(async () =>
      cameraProps!.onObstacle({ kind: "obstacle", label: "Pole", direction: "ahead", guidance: { kind: "blocked", distanceFeet: 5 } }),
    );
    expect(alertSpy).toHaveBeenCalledWith(expect.objectContaining({ title: "Obstacle Ahead" }), "normal", { critical: true, priority: "danger" });
    // The turn the first alert cut off is said again, fresh, after the obstacles.
    await act(async () => {
      await Promise.resolve();
    });
    const turnCalls = speakSpy.mock.calls.filter(([, o]) => (o as { priority?: string } | undefined)?.priority === "turn");
    expect(turnCalls.map(([t]) => t).filter((t) => t === turn).length).toBeGreaterThanOrEqual(2);
  });

  it("keeps Repeat and Stop in place: alerts pile up in their own scrolling area, not above the buttons", async () => {
    await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    for (const label of ["Chair", "Table", "Person", "Bench", "Pole"]) {
      await act(async () => cameraProps!.onObstacle({ kind: "obstacle", label, direction: "left" }));
    }
    const feed = screen.getByTestId("guiding-feed");
    const controls = screen.getByTestId("guiding-controls");
    // The alerts are inside the scrolling feed; the buttons are not.
    expect(within(feed).getAllByText(/Obstacle Ahead/).length).toBeGreaterThan(0);
    expect(within(feed).queryByText("Stop")).toBeNull();
    expect(within(controls).getByText("Stop")).toBeTruthy();
    expect(within(controls).getByText("Repeat")).toBeTruthy();
    expect(feed.props.style).toEqual(expect.objectContaining({ flex: 1 }));
  });

  it("shows model download progress, then announces the camera once ready", async () => {
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    await act(async () => cameraProps!.onStatus?.({ kind: "loading", progress: 0.42 }));
    expect(screen.getByText(mainCopy.cameraLoading(42))).toBeTruthy();
    await act(async () => cameraProps!.onStatus?.({ kind: "ready" }));
    await act(async () => cameraProps!.onStatus?.({ kind: "ready" }));
    expect(speakSpy.mock.calls.filter(([text]) => text === mainCopy.cameraOn)).toHaveLength(1);
  });

  it("speaks and logs a real obstacle with no invented distance", async () => {
    const alertSpy = jest.spyOn(SpeechController.prototype, "speakAlert");
    await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    await act(async () => cameraProps!.onObstacle({ kind: "obstacle", label: "Chair", direction: "left" }));
    expect(screen.getByText("Obstacle Ahead")).toBeTruthy();
    expect(screen.getByText("Chair ahead, on your left.")).toBeTruthy();
    expect(alertSpy).toHaveBeenCalled();
    expect(activityLog.getAll().some((e) => e.detail === "Chair ahead, on your left.")).toBe(true);
  });

  it("answers 'what's in front of me' from the latest camera frame", async () => {
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());

    await fireAccessibilityAction("describeAhead");
    expect(speakSpy).toHaveBeenLastCalledWith(mainCopy.cameraStarting, expect.anything());

    const seen = toSeenObjects(
      [
        { label: "bottle", confidence: 0.9, box: { xmin: 180, ymin: 250, xmax: 300, ymax: 400 } },
        { label: "chair", confidence: 0.7, box: { xmin: 10, ymin: 200, xmax: 110, ymax: 400 } },
      ],
      480,
      640,
    );
    await act(async () => cameraProps!.onFrame?.(seen, Date.now()));
    await fireAccessibilityAction("describeAhead");
    expect(speakSpy).toHaveBeenLastCalledWith("I can see: Bottle, straight ahead, about 2 feet; Chair, on your left, about 7 feet.", expect.anything());

    await act(async () => cameraProps!.onFrame?.([], Date.now()));
    await fireAccessibilityAction("describeAhead");
    expect(speakSpy).toHaveBeenLastCalledWith(mainCopy.nothingRecognised, expect.anything());
  });

  it("shows what the camera sees on every frame, hazard or not — on screen, hidden from TalkBack", async () => {
    const hidden = { includeHiddenElements: true };
    await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    await act(async () => cameraProps!.onStatus?.({ kind: "ready" }));
    expect(screen.queryByTestId("guiding-camera-seen", hidden)).toBeNull();

    const seen = toSeenObjects([{ label: "laptop", confidence: 0.8, box: { xmin: 400, ymin: 100, xmax: 470, ymax: 200 } }], 480, 640);
    await act(async () => cameraProps!.onFrame?.(seen, Date.now()));
    expect(screen.getByText("Camera sees: Laptop, on your right, about 3 feet.", hidden)).toBeTruthy();
    // Changes every second: TalkBack doesn't read it (Cue speaks what matters).
    expect(screen.queryByText("Camera sees: Laptop, on your right, about 3 feet.")).toBeNull();

    await act(async () => cameraProps!.onFrame?.([], Date.now()));
    expect(screen.getByText(mainCopy.cameraSeesNothing, hidden)).toBeTruthy();
  });

  describe("when the camera can't see (PS6)", () => {
    const dark = { visibility: "dark", meanLuma: 8, spread: 3 } as const;
    const ok = { visibility: "ok", meanLuma: 120, spread: 40 } as const;
    beforeEach(() => resetLowVisionSnooze());

    async function renderWithSos() {
      const utils = await renderRoute({ guiding: GuidingScreen, home: HomeScreen, sos: SosScreen }, { initialUrl: "/guiding?placeId=home" });
      await waitFor(() => expect(cameraProps).not.toBeNull());
      await act(async () => cameraProps!.onStatus?.({ kind: "ready" }));
      return utils;
    }

    it("shows a low-vision note after two bad frames, with the measured light and detail, and clears it when the view recovers", async () => {
      await renderWithSos();
      await act(async () => cameraProps!.onVisibility?.(dark, 1000));
      expect(screen.queryByTestId("guiding-camera-vision-low")).toBeNull();
      await act(async () => cameraProps!.onVisibility?.(dark, 2000));
      expect(screen.getByText(`${mainCopy.cameraVisionLow} (light 8, detail 3)`)).toBeTruthy();
      await act(async () => cameraProps!.onVisibility?.(ok, 3000));
      expect(screen.queryByTestId("guiding-camera-vision-low")).toBeNull();
    });

    it("hands over to the emergency call after several dark frames in a row", async () => {
      const utils = await renderWithSos();
      for (let i = 1; i <= 3; i++) await act(async () => cameraProps!.onVisibility?.(dark, i * 1000));
      expect(utils.getPathname()).toBe("/guiding");
      await act(async () => cameraProps!.onVisibility?.(dark, 4000));
      await waitFor(() => expect(utils.getPathname()).toBe("/sos"));
      expect(utils.getSearchParams()).toMatchObject({ reason: "low-vision", placeId: "home" });
    });

    it("stays on navigation while snoozed after the user declined", async () => {
      snoozeLowVisionWarnings();
      const utils = await renderWithSos();
      for (let i = 1; i <= 6; i++) await act(async () => cameraProps!.onVisibility?.(dark, Date.now()));
      expect(utils.getPathname()).toBe("/guiding");
      expect(screen.getByTestId("guiding-camera-vision-low")).toBeTruthy();
    });
  });

  it("tells the user to use their cane if the camera fails", async () => {
    const speakSpy = jest.spyOn(SpeechController.prototype, "speak");
    await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    await act(async () => cameraProps!.onStatus?.({ kind: "error", message: "boom" }));
    expect(speakSpy).toHaveBeenCalledWith(mainCopy.cameraFailed, { priority: "danger" });
    expect(screen.getByTestId("guiding-camera-status").props.children).toContain("boom");
  });

  it("stops and goes home when the app is backgrounded in camera mode", async () => {
    let backgroundApp: ((state: "active" | "background" | "inactive") => void) | undefined;
    jest.spyOn(services.appLifecycle, "addStateListener").mockImplementation((cb) => {
      backgroundApp = cb;
      return () => {};
    });
    const utils = await renderGuiding();
    await waitFor(() => expect(cameraProps).not.toBeNull());
    await act(async () => backgroundApp?.("background"));
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
  });

  it("says obstacle detection is off when camera permission is refused — no demo alerts", async () => {
    jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("denied");
    jest.spyOn(services.permissions, "requestCamera").mockResolvedValue("denied");
    await renderGuiding();
    await waitFor(() => expect(screen.getAllByText(mainCopy.cameraUnavailable).length).toBeGreaterThan(0));
    expect(cameraProps).toBeNull();
    expect(screen.queryByText("Path Clear")).toBeNull();
  });
});
