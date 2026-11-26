import { fireEvent, render } from "@testing-library/react-native";
import { Text } from "react-native";
import { SpeechProvider } from "@/speech/SpeechProvider.tsx";
import { AppShell } from "./AppShell.tsx";

async function renderShell(overrides: Partial<React.ComponentProps<typeof AppShell>> = {}) {
  const onBackPress = jest.fn();
  const onProfilePress = jest.fn();
  const onTabChange = jest.fn();
  const utils = await render(
    <SpeechProvider>
      <AppShell
        title="Cue"
        showBack={false}
        showProfile
        showTabBar
        activeTab="home"
        onBackPress={onBackPress}
        onProfilePress={onProfilePress}
        onTabChange={onTabChange}
        {...overrides}
      >
        <Text>Screen content</Text>
      </AppShell>
    </SpeechProvider>,
  );
  return { ...utils, onBackPress, onProfilePress, onTabChange };
}

describe("AppShell", () => {
  it("renders the AppBar title, the screen content, and the tab bar", async () => {
    const { getByText } = await renderShell();
    expect(getByText("Cue")).toBeTruthy();
    expect(getByText("Screen content")).toBeTruthy();
    expect(getByText("Home")).toBeTruthy();
    expect(getByText("Places")).toBeTruthy();
  });

  it("hides the tab bar when showTabBar is false", async () => {
    const { queryByText } = await renderShell({ showTabBar: false });
    expect(queryByText("Places")).toBeNull();
  });

  it("navigates via onTabChange when a tab is pressed", async () => {
    const { getByText, onTabChange } = await renderShell();
    fireEvent.press(getByText("Places"));
    expect(onTabChange).toHaveBeenCalledWith("places");
  });

  it("calls onBackPress from the AppBar's back button", async () => {
    const { getByLabelText, onBackPress } = await renderShell({ showBack: true, showTabBar: false });
    fireEvent.press(getByLabelText("Back"));
    expect(onBackPress).toHaveBeenCalledTimes(1);
  });
});
