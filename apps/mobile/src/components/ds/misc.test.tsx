import { fireEvent, render } from "@testing-library/react-native";
import { Badge } from "./Badge.tsx";
import { IconButton } from "./IconButton.tsx";
import { Card } from "./Card.tsx";
import { VoiceStatus } from "./VoiceStatus.tsx";
import { TabBar } from "./TabBar.tsx";
import { Text } from "react-native";

describe("Badge", () => {
  it("renders its text with a tone", async () => {
    const { getByText } = await render(<Badge tone="safe">Granted</Badge>);
    expect(getByText("Granted")).toBeTruthy();
  });
});

describe("IconButton", () => {
  it("requires and exposes an accessibilityLabel", async () => {
    const { getByLabelText } = await render(<IconButton icon="arrow-left" accessibilityLabel="Back" onPress={() => {}} />);
    expect(getByLabelText("Back")).toBeTruthy();
  });

  it("fires onPress", async () => {
    const onPress = jest.fn();
    const { getByLabelText } = await render(<IconButton icon="circle-user-round" accessibilityLabel="Profile" onPress={onPress} />);
    fireEvent.press(getByLabelText("Profile"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("Card", () => {
  it("renders children", async () => {
    const { getByText } = await render(
      <Card>
        <Text>Spoken on launch</Text>
      </Card>,
    );
    expect(getByText("Spoken on launch")).toBeTruthy();
  });

  it("becomes a pressable button when interactive", async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <Card interactive onPress={onPress} accessibilityLabel="Start guiding">
        <Text>Start guiding</Text>
      </Card>,
    );
    fireEvent.press(getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("VoiceStatus", () => {
  it("shows the listening state by default title", async () => {
    const { getByText } = await render(<VoiceStatus state="listening" />);
    expect(getByText("Listening…")).toBeTruthy();
  });

  it("shows a custom title/detail when provided", async () => {
    const { getByText } = await render(<VoiceStatus state="muted" title="Guiding stopped" detail="Glasses disconnected. Use your cane." />);
    expect(getByText("Guiding stopped")).toBeTruthy();
    expect(getByText("Glasses disconnected. Use your cane.")).toBeTruthy();
  });
});

describe("TabBar", () => {
  const items = [
    { id: "home", label: "Home", icon: "house" as const },
    { id: "places", label: "Places", icon: "map-pin" as const },
    { id: "log", label: "Log", icon: "list" as const },
    { id: "settings", label: "Settings", icon: "settings" as const },
  ];

  it("marks the active tab as selected", async () => {
    const { getByRole } = await render(<TabBar items={items} value="places" onChange={() => {}} />);
    expect(getByRole("tab", { name: "Places" }).props.accessibilityState.selected).toBe(true);
    expect(getByRole("tab", { name: "Home" }).props.accessibilityState.selected).toBe(false);
  });

  it("calls onChange with the tapped tab id", async () => {
    const onChange = jest.fn();
    const { getByRole } = await render(<TabBar items={items} value="home" onChange={onChange} />);
    fireEvent.press(getByRole("tab", { name: "Log" }));
    expect(onChange).toHaveBeenCalledWith("log");
  });
});
