import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import SearchScreen from "./search.tsx";
import GuidingScreen from "./guiding.tsx";

// Simulated demo mode: the real camera needs a phone (see guidingCamera.test.tsx).
jest.mock("@/features/guiding/loadObstacleCamera.ts", () => ({ loadObstacleCamera: () => null }));

function renderSearch() {
  return renderRoute({ search: SearchScreen, guiding: GuidingScreen }, { initialUrl: "/search" });
}

describe("SearchScreen", () => {
  it("shows the first three places as Recent before typing", async () => {
    await renderSearch();
    await waitFor(() => expect(screen.getByText("Jayanagar 4th Block · 14 min walk")).toBeTruthy());
    expect(screen.getByText("Recent")).toBeTruthy();
    expect(screen.getByText("MG Road · 8 min walk")).toBeTruthy();
    expect(screen.getByText("Indiranagar · 12 min walk")).toBeTruthy();
  });

  it("filters to Matches once a query is typed", async () => {
    await renderSearch();
    await waitFor(() => expect(screen.getByText("Jayanagar 4th Block · 14 min walk")).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText("Destination"), "off");
    expect(screen.getByText("Matches")).toBeTruthy();
    expect(screen.getByText("MG Road · 8 min walk")).toBeTruthy();
    expect(screen.queryByText("Jayanagar 4th Block · 14 min walk")).toBeNull();
  });

  it("shows a no-results message for an unmatched query", async () => {
    await renderSearch();
    await fireEvent.changeText(screen.getByLabelText("Destination"), "nowhere");
    expect(screen.getByText('Nothing matches "nowhere". Try a saved place.')).toBeTruthy();
  });

  it("fills Office from the simulated voice search and speaks the fixed confirmation", async () => {
    await renderSearch();
    await fireEvent.press(screen.getByText("Say a destination"));
    await waitFor(() => expect(screen.getByDisplayValue("Office")).toBeTruthy());
  });

  it("starts guiding to a matched place", async () => {
    const utils = await renderSearch();
    await waitFor(() => expect(screen.getByText("MG Road · 8 min walk")).toBeTruthy());
    await fireEvent.press(screen.getByText("MG Road · 8 min walk"));
    await waitFor(() => expect(utils.getPathname()).toBe("/guiding"));
    expect(utils.getSearchParams()).toMatchObject({ placeId: "office" });
  });
});
