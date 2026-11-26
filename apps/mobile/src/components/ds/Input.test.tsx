import { fireEvent, render } from "@testing-library/react-native";
import { Input } from "./Input.tsx";

describe("Input", () => {
  it("renders label, hint and value", async () => {
    const { getByText, getByDisplayValue } = await render(<Input label="Email" hint="you@example.com" value="a@b.com" onChangeText={() => {}} />);
    expect(getByText("Email")).toBeTruthy();
    expect(getByText("you@example.com")).toBeTruthy();
    expect(getByDisplayValue("a@b.com")).toBeTruthy();
  });

  it("shows the error instead of the hint, in the danger color path", async () => {
    const { getByText, queryByText } = await render(
      <Input label="Email" hint="you@example.com" error="Enter an email address you can open." value="" onChangeText={() => {}} />,
    );
    expect(getByText("Enter an email address you can open.")).toBeTruthy();
    expect(queryByText("you@example.com")).toBeNull();
  });

  it("calls onChangeText as the user types", async () => {
    const onChangeText = jest.fn();
    const { getByLabelText } = await render(<Input label="Email" value="" onChangeText={onChangeText} />);
    fireEvent.changeText(getByLabelText("Email"), "hi@cue.app");
    expect(onChangeText).toHaveBeenCalledWith("hi@cue.app");
  });

  it("supports secureTextEntry for password fields", async () => {
    const { getByLabelText } = await render(<Input label="Password" value="secret" onChangeText={() => {}} secureTextEntry />);
    expect(getByLabelText("Password").props.secureTextEntry).toBe(true);
  });
});
