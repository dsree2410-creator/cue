// Integration test (Task 31) — the Jest/RNTL analog of
// maestro/find_place_and_guide.yaml and maestro/sos_call.yaml: start from
// Home, search a saved place, guide to it, then separately reach SOS via
// Home's Emergency call button and hold through the full M6 arm/countdown.
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import HomeScreen from "@/app/home.tsx";
import SearchScreen from "@/app/search.tsx";
import GuidingScreen from "@/app/guiding.tsx";
import SosScreen from "@/app/sos.tsx";
import { activityLog } from "@/state/activityLog.ts";

// Simulated demo mode: the real camera needs a phone (see guidingCamera.test.tsx).
jest.mock("@/features/guiding/loadObstacleCamera.ts", () => ({ loadObstacleCamera: () => null }));

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("Guiding journey (home → search → guide → stop)", () => {
  afterEach(() => activityLog.__reset());

  it("finds a saved place from Home, guides to it, and returns home on Stop", async () => {
    const utils = await renderRoute({ home: HomeScreen, search: SearchScreen, guiding: GuidingScreen }, { initialUrl: "/home" });

    await fireEvent.press(screen.getByText("Start guiding"));
    await waitFor(() => expect(utils.getPathname()).toBe("/search"));

    await fireEvent.changeText(screen.getByLabelText("Destination"), "Office");
    await waitFor(() => expect(screen.getByText("Office")).toBeTruthy());
    await fireEvent.press(screen.getByText("Office"));
    await waitFor(() => expect(utils.getPathname()).toBe("/guiding"));

    await waitFor(() => expect(screen.getByText("Path Clear")).toBeTruthy(), { timeout: 4000 });
    await fireEvent.press(screen.getByText("Stop"));
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
  });
});

describe("SOS journey (home → emergency call → armed → counting → calling)", () => {
  it("reaches SOS from Home's Emergency call button and completes the M6 hold/countdown", async () => {
    const utils = await renderRoute({ home: HomeScreen, sos: SosScreen }, { initialUrl: "/home" });

    await fireEvent.press(screen.getByText("Emergency call"));
    await waitFor(() => expect(utils.getPathname()).toBe("/sos"));
    await waitFor(() => expect(screen.getByText("Hold to call Priya")).toBeTruthy());

    const target = screen.getByTestId("sos-target");
    await fireEvent(target, "pressIn");
    await sleep(2050);
    await fireEvent(target, "pressOut");
    await waitFor(() => expect(screen.getByText("Calling Priya in 3")).toBeTruthy());

    await waitFor(() => expect(screen.getByText("Calling Priya")).toBeTruthy(), { timeout: 5000 });
  }, 8000);
});
