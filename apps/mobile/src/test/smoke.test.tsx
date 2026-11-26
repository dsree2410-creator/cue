import { render } from "@testing-library/react-native";
import { Text, View } from "react-native";
import { formatBytes } from "@cue/shared";

function Hello() {
  return (
    <View>
      <Text>Hello Cue</Text>
    </View>
  );
}

describe("test harness smoke test", () => {
  it("renders with React Native Testing Library", async () => {
    const { getByText } = await render(<Hello />);
    expect(getByText("Hello Cue")).toBeTruthy();
  });

  it("resolves @cue/shared through the workspace alias", () => {
    expect(formatBytes(1024)).toBe("1.0 KB");
  });
});
