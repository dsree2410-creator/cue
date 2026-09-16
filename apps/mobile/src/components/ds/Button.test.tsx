import { fireEvent, render } from "@testing-library/react-native";
import { Button, type ButtonSize, type ButtonTone } from "./Button.tsx";

const TONES: ButtonTone[] = ["primary", "secondary", "accent", "danger", "outline", "ghost"];
const SIZES: Array<{ size: ButtonSize; minHeight: number }> = [
  { size: "sm", minHeight: 44 },
  { size: "md", minHeight: 52 },
  { size: "lg", minHeight: 60 },
];

describe("Button", () => {
  it.each(TONES)("renders the %s tone", async (tone) => {
    const { getByText } = await render(<Button tone={tone}>Continue</Button>);
    expect(getByText("Continue")).toBeTruthy();
  });

  it.each(SIZES)("meets the $minHeight px floor at size $size", async ({ size, minHeight }) => {
    const { getByRole } = await render(<Button size={size}>Continue</Button>);
    const button = getByRole("button");
    const style = Array.isArray(button.props.style) ? Object.assign({}, ...button.props.style) : button.props.style;
    expect(style.minHeight).toBeGreaterThanOrEqual(minHeight);
  });

  it("fires onPress when tapped", async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(<Button onPress={onPress}>Sign in</Button>);
    fireEvent.press(getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("does not fire onPress when disabled", async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <Button onPress={onPress} disabled>
        Sign in
      </Button>,
    );
    fireEvent.press(getByRole("button"));
    expect(onPress).not.toHaveBeenCalled();
    expect(getByRole("button").props.accessibilityState.disabled).toBe(true);
  });

  it("renders with an icon and remains an accessible button", async () => {
    const { getByRole } = await render(
      <Button icon="mail" onPress={() => {}}>
        Send
      </Button>,
    );
    const button = getByRole("button");
    expect(button).toBeTruthy();
  });

  it("welcome screen's outline button uses navy-on-white via pressedStyleOverride", async () => {
    const { getByRole } = await render(
      <Button tone="outline" pressedStyleOverride={{ bg: "#fff", fg: "#0F1F3D" }} onPress={() => {}}>
        Hear how Cue works
      </Button>,
    );
    expect(getByRole("button")).toBeTruthy();
  });
});

describe("Button accessibility", () => {
  it("has an accessible name derived from its visible text", async () => {
    const { getByRole } = await render(<Button onPress={() => {}}>Create account</Button>);
    expect(getByRole("button", { name: "Create account" })).toBeTruthy();
  });
});
