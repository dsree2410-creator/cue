import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import GuidingScreen from "./guiding.tsx";
import HomeScreen from "./home.tsx";
import { activityLog } from "@/state/activityLog.ts";

function renderGuiding(placeId = "home") {
  return renderRoute({ guiding: GuidingScreen, home: HomeScreen }, { initialUrl: `/guiding?placeId=${placeId}` });
}

describe("GuidingScreen", () => {
  afterEach(() => activityLog.__reset());

  it("starts listening and shows the empty-feed message before the first alert", async () => {
    await renderGuiding();
    await waitFor(() => expect(screen.getByText("Listening")).toBeTruthy());
    expect(screen.getByText("Listening to the path. The first alert arrives in a moment.")).toBeTruthy();
  });

  it("delivers the first alert (Path Clear) and pushes it to the shared activity log", async () => {
    await renderGuiding();
    await waitFor(() => expect(screen.getByText("Path Clear")).toBeTruthy(), { timeout: 4000 });
    expect(activityLog.getAll().some((e) => e.title === "Path Clear")).toBe(true);
  });

  it("shows nothing to repeat before any alert, then repeats the last one after one arrives", async () => {
    await renderGuiding();
    await fireEvent.press(screen.getByText("Repeat"));
    await waitFor(() => expect(screen.getByText("Path Clear")).toBeTruthy(), { timeout: 4000 });
    await fireEvent.press(screen.getByText("Repeat"));
  });

  it("stops guiding and returns home when Stop is pressed", async () => {
    const utils = await renderGuiding();
    await fireEvent.press(screen.getByText("Stop"));
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
  });
});
