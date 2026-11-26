import { fireEvent, render } from "@testing-library/react-native";
import { Checkbox } from "./Checkbox.tsx";

describe("Checkbox", () => {
  it("renders the label and reports unchecked by default", async () => {
    const { getByRole, getByText } = await render(<Checkbox checked={false} onChange={() => {}} label="I accept the terms and privacy notice" />);
    expect(getByText("I accept the terms and privacy notice")).toBeTruthy();
    expect(getByRole("checkbox").props.accessibilityState.checked).toBe(false);
  });

  it("toggles on press", async () => {
    const onChange = jest.fn();
    const { getByRole } = await render(<Checkbox checked={false} onChange={onChange} label="Keep me signed in" />);
    fireEvent.press(getByRole("checkbox"));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
