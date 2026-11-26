import { fireEvent, render } from "@testing-library/react-native";
import { StatusAlert, type StatusTone } from "./StatusAlert.tsx";

const TONES: StatusTone[] = ["danger", "warning", "safe", "info"];

describe("StatusAlert", () => {
  it.each(TONES)("renders the %s tone with a title and detail", async (tone) => {
    const { getByText } = await render(<StatusAlert tone={tone} title="Check Your Details" detail="Enter an email address you can open." />);
    expect(getByText("Check Your Details")).toBeTruthy();
    expect(getByText("Enter an email address you can open.")).toBeTruthy();
  });

  it("uses accessibilityRole=alert for the danger tone", async () => {
    const { getByText } = await render(<StatusAlert tone="danger" title="Code Not Accepted" detail="Enter all 6 digits from the email." />);
    // RNTL's getByRole doesn't recognize "alert" as a queryable role (it's
    // not in its supported role list), so this asserts the prop directly —
    // TalkBack still announces it as an alert via the raw accessibilityRole.
    const container = getByText("Code Not Accepted").parent?.parent;
    expect(container?.props.accessibilityRole).toBe("alert");
  });

  it("is pressable when onPress is provided (used for log replay)", async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(<StatusAlert tone="safe" title="Path Clear" detail="You can continue straight." onPress={onPress} />);
    fireEvent.press(getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
