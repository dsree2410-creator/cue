import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import AimScreen from "./aim.tsx";
import PracticeScreen from "./practice.tsx";

function renderAim() {
  return renderRoute({ aim: AimScreen, practice: PracticeScreen }, { initialUrl: "/aim" });
}

describe("AimScreen", () => {
  it("prompts to read before anything has been read", async () => {
    await renderAim();
    expect(screen.getByText("Reading")).toBeTruthy();
    expect(screen.getByText("Point your head at a sign or a page.")).toBeTruthy();
    expect(screen.getByText("Read what I see")).toBeTruthy();
  });

  it("reads the aimed text and shows the Aim Looks Right confirmation on first tap", async () => {
    await renderAim();
    await fireEvent.press(screen.getByText("Read what I see"));
    await waitFor(() => expect(screen.getByText('"Platform 3 — Trains to Central"')).toBeTruthy());
    expect(screen.getByText("Aim Looks Right")).toBeTruthy();
    expect(screen.getByText("Aim is good")).toBeTruthy();
  });

  it("moves to practice on the second tap", async () => {
    const utils = await renderAim();
    await fireEvent.press(screen.getByText("Read what I see"));
    await waitFor(() => expect(screen.getByText("Aim is good")).toBeTruthy());
    await fireEvent.press(screen.getByText("Aim is good"));
    expect(utils.getPathname()).toBe("/practice");
  });
});
