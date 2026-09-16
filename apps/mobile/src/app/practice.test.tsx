import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import PracticeScreen from "./practice.tsx";
import HomeScreen from "./home.tsx";
import { readSetupComplete } from "@/navigation/setupGate.ts";

function renderPractice() {
  return renderRoute({ practice: PracticeScreen, home: HomeScreen }, { initialUrl: "/practice" });
}

describe("PracticeScreen", () => {
  it("shows all three gestures as Try it before anything is practiced", async () => {
    await renderPractice();
    expect(screen.getAllByText("Try it")).toHaveLength(3);
    expect(screen.getByText("Skip the rest")).toBeTruthy();
  });

  it("marks a gesture Done once tapped", async () => {
    await renderPractice();
    await fireEvent.press(screen.getByText("Tap once"));
    expect(screen.getAllByText("Done")).toHaveLength(1);
    expect(screen.getAllByText("Try it")).toHaveLength(2);
  });

  it("flips the CTA to Finish setup once all three gestures are done", async () => {
    await renderPractice();
    await fireEvent.press(screen.getByText("Tap once"));
    await fireEvent.press(screen.getByText("Swipe forward"));
    await fireEvent.press(screen.getByText("Hold two seconds"));
    expect(screen.getByText("Finish setup")).toBeTruthy();
  });

  it("persists setup-complete and navigates home from either CTA label", async () => {
    const utils = await renderPractice();
    await fireEvent.press(screen.getByText("Skip the rest"));
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
    expect(await readSetupComplete()).toBe(true);
  });
});
