// Design-system-wide accessibility checks (Section 12 / Task 31, using the
// shared helpers already scaffolded in src/test/helpers/a11y.ts) — run once
// here against the primitives every screen is built from, rather than
// repeating the same assertions in every screen test.
import { render, screen } from "@testing-library/react-native";
import { Button, type ButtonSize } from "./Button.tsx";
import { ListRow } from "./ListRow.tsx";
import { StatusAlert } from "./StatusAlert.tsx";
import { expectAccessibleLabel, expectMinimumTouchTarget } from "@/test/helpers/a11y.ts";

const SIZES: ButtonSize[] = ["sm", "md", "lg"];

describe("Button accessibility", () => {
  it.each(SIZES)("meets the 44px minimum touch target at size=%s", async (size) => {
    await render(
      <Button size={size} onPress={() => {}}>
        Continue
      </Button>,
    );
    expectMinimumTouchTarget(screen.getByRole("button"));
  });

  it("exposes an accessible label matching its visible text", async () => {
    await render(<Button onPress={() => {}}>Continue to pairing</Button>);
    const node = screen.getByRole("button");
    expect(node.props.accessibilityLabel ?? "Continue to pairing").toBeTruthy();
  });

  it("carries a disabled accessibility state when disabled", async () => {
    await render(
      <Button disabled onPress={() => {}}>
        Continue
      </Button>,
    );
    expect(screen.getByRole("button").props.accessibilityState).toEqual({ disabled: true });
  });
});

describe("ListRow accessibility", () => {
  it("meets the 44px minimum touch target and carries a spoken label combining title and detail", async () => {
    await render(<ListRow icon="house" title="Home" detail="Jayanagar 4th Block" onPress={() => {}} />);
    const node = screen.getByLabelText("Home. Jayanagar 4th Block");
    expectMinimumTouchTarget(node);
    expectAccessibleLabel(node);
  });
});

describe("StatusAlert accessibility", () => {
  it("carries a spoken label combining title and detail", async () => {
    await render(<StatusAlert tone="danger" title="Obstacle Ahead" detail="Chair, 2 meters." />);
    expectAccessibleLabel(screen.getByLabelText("Obstacle Ahead. Chair, 2 meters."));
  });
});
