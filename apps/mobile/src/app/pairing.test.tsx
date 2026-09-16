import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import PairingScreen from "./pairing.tsx";
import AimScreen from "./aim.tsx";

function renderPairing() {
  return renderRoute({ pairing: PairingScreen, aim: AimScreen }, { initialUrl: "/pairing" });
}

describe("PairingScreen", () => {
  it("shows the searching state on mount", async () => {
    await renderPairing();
    expect(screen.getByText("Looking for your glasses")).toBeTruthy();
    expect(screen.getByText("Searching")).toBeTruthy();
  });

  it("finds Cue Glasses and Earphones after the search completes", async () => {
    await renderPairing();
    await waitFor(() => expect(screen.getByText("Glasses found")).toBeTruthy(), { timeout: 3000 });
    expect(screen.getByText("Cue Glasses")).toBeTruthy();
    expect(screen.getByText("Battery 82 percent")).toBeTruthy();
    expect(screen.getByText("Earphones")).toBeTruthy();
  });

  it("connects and moves to aim when Cue Glasses is tapped", async () => {
    const utils = await renderPairing();
    await waitFor(() => expect(screen.getByText("Cue Glasses")).toBeTruthy(), { timeout: 3000 });
    await fireEvent.press(screen.getByText("Cue Glasses"));
    await waitFor(() => expect(utils.getPathname()).toBe("/aim"));
  });

  it("searches again from the secondary button", async () => {
    await renderPairing();
    await waitFor(() => expect(screen.getByText("Glasses found")).toBeTruthy(), { timeout: 3000 });
    await fireEvent.press(screen.getByText("Search again"));
    expect(screen.getByText("Looking for your glasses")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("Glasses found")).toBeTruthy(), { timeout: 3000 });
  });
});
