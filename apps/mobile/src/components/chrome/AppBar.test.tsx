import { fireEvent, render } from "@testing-library/react-native";
import { AppBar } from "./AppBar.tsx";

describe("AppBar", () => {
  it("shows the logo, not a back button, when showBack is false", async () => {
    const { queryByLabelText, getByText } = await render(<AppBar title="Cue" showBack={false} showProfile={false} />);
    expect(getByText("Cue")).toBeTruthy();
    expect(queryByLabelText("Back")).toBeNull();
  });

  it("shows a back button instead of the logo when showBack is true", async () => {
    const onBackPress = jest.fn();
    const { getByLabelText } = await render(<AppBar title="Create account" showBack showProfile={false} onBackPress={onBackPress} />);
    fireEvent.press(getByLabelText("Back"));
    expect(onBackPress).toHaveBeenCalledTimes(1);
  });

  it("shows the profile button only when showProfile is true", async () => {
    const { queryByLabelText, rerender } = await render(<AppBar title="Cue" showBack={false} showProfile={false} />);
    expect(queryByLabelText("Profile")).toBeNull();

    const onProfilePress = jest.fn();
    await rerender(<AppBar title="Cue" showBack={false} showProfile onProfilePress={onProfilePress} />);
    fireEvent.press(queryByLabelText("Profile")!);
    expect(onProfilePress).toHaveBeenCalledTimes(1);
  });

  it("renders the centered title text", async () => {
    const { getByText } = await render(<AppBar title="Setup · Step 1 of 4" showBack showProfile={false} />);
    expect(getByText("Setup · Step 1 of 4")).toBeTruthy();
  });
});
