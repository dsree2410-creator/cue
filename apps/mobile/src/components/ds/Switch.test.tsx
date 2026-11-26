import { fireEvent, render } from "@testing-library/react-native";
import { Switch } from "./Switch.tsx";

describe("Switch", () => {
  it("renders label and description", async () => {
    const { getByText } = await render(
      <Switch checked={false} onChange={() => {}} label="Spatial tone before speech" description="A short tone panned left or right, then the sentence." />,
    );
    expect(getByText("Spatial tone before speech")).toBeTruthy();
    expect(getByText("A short tone panned left or right, then the sentence.")).toBeTruthy();
  });

  it("reports checked state via accessibilityState", async () => {
    const { getByRole } = await render(<Switch checked onChange={() => {}} label="Duck under TalkBack" />);
    expect(getByRole("switch").props.accessibilityState.checked).toBe(true);
  });

  it("toggles on press", async () => {
    const onChange = jest.fn();
    const { getByRole } = await render(<Switch checked={false} onChange={onChange} label="Duck under TalkBack" />);
    fireEvent.press(getByRole("switch"));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
