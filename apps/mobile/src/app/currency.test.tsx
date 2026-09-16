import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import CurrencyScreen from "./currency.tsx";
import HomeScreen from "./home.tsx";

function renderCurrency() {
  return renderRoute({ currency: CurrencyScreen, home: HomeScreen }, { initialUrl: "/currency" });
}

describe("CurrencyScreen", () => {
  it("shows the placeholder amount and pre-read hint before reading", async () => {
    await renderCurrency();
    expect(screen.getByText("—")).toBeTruthy();
    expect(screen.getByText("Hold the note anywhere in view, then tap Read.")).toBeTruthy();
    expect(screen.getByText("Read the note")).toBeTruthy();
  });

  it("reads a note and shows an amount with a confidence alert", async () => {
    await renderCurrency();
    await fireEvent.press(screen.getByText("Read the note"));
    await waitFor(() => expect(screen.getByText("Read again")).toBeTruthy());
    expect(screen.getByText("Read in 0.6 seconds.")).toBeTruthy();
    const highOrLow = screen.queryByText("Confidence High") ?? screen.queryByText("Low Confidence");
    expect(highOrLow).toBeTruthy();
  });

  it("returns home from the ghost button", async () => {
    const utils = await renderCurrency();
    await fireEvent.press(screen.getByText("Back to home"));
    expect(utils.getPathname()).toBe("/home");
  });
});
