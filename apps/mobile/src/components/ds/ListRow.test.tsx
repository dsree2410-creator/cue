import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { ListRow } from "./ListRow.tsx";
import { colors } from "@/theme/colors.ts";
import { layout, space } from "@/theme/spacing.ts";

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

describe("ListRow", () => {
  it("renders title and detail", async () => {
    const { getByText } = await render(<ListRow icon="house" title="Home" detail="Jayanagar 4th Block · 14 min walk" />);
    expect(getByText("Home")).toBeTruthy();
    expect(getByText("Jayanagar 4th Block · 14 min walk")).toBeTruthy();
  });

  it("is not a button when there is no onPress (e.g. a static Earphones row)", async () => {
    const { queryByRole } = await render(<ListRow icon="headphones" title="Earphones" detail="Connected" chevron={false} />);
    expect(queryByRole("button")).toBeNull();
  });

  it("fires onPress and exposes an accessible name when interactive", async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(<ListRow icon="glasses" title="Glasses" detail="Battery 82 percent" onPress={onPress} />);
    const row = getByRole("button");
    fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  // Regression guard: the static Earphones row on Home lost its row layout (icon
  // stacked above the text, no padding/background/border) because a plain View
  // was handed a style *function*, which only Pressable understands.
  describe("static (no onPress) row layout", () => {
    // Same props the Home screen uses for its Earphones row.
    const staticRow = <ListRow testID="row" icon="headphones" tone="teal" title="Earphones" detail="Connected" chevron={false} />;

    it("lays icon and text out on one horizontal line, like a tappable row", async () => {
      const { getByTestId } = await render(staticRow);
      const style = styleOf(getByTestId("row"));
      expect(style).toMatchObject({
        flexDirection: "row",
        alignItems: "center",
        gap: space[5],
        minHeight: layout.tapMin,
        paddingVertical: space[4],
        paddingHorizontal: space[5],
        backgroundColor: colors.surface.card,
        borderBottomWidth: 1,
        borderBottomColor: colors.border.subtle,
      });
    });

    it("has exactly the same container style as a tappable row (resting)", async () => {
      const { getByTestId: staticGet } = await render(staticRow);
      const staticStyle = styleOf(staticGet("row"));
      const { getByTestId: tapGet } = await render(
        <ListRow testID="tap" icon="glasses" tone="teal" title="Glasses" detail="Battery 82 percent" chevron={false} onPress={() => {}} />,
      );
      expect(staticStyle).toEqual(styleOf(tapGet("tap")));
    });

    it("stays non-interactive: no button role, label, handler or touch responder", async () => {
      const { getByTestId, queryByRole, queryAllByRole } = await render(staticRow);
      expect(queryByRole("button")).toBeNull();
      expect(queryAllByRole("button")).toHaveLength(0);
      const props = getByTestId("row").props;
      expect(props.accessibilityRole).toBeUndefined();
      expect(props.accessibilityLabel).toBeUndefined();
      expect(props.accessible).not.toBe(true);
      expect(props.onPress).toBeUndefined();
      expect(props.onStartShouldSetResponder).toBeUndefined();
    });

    it("still exposes its text to a screen reader as plain content", async () => {
      const { getByText } = await render(staticRow);
      expect(getByText("Earphones")).toBeTruthy();
      expect(getByText("Connected")).toBeTruthy();
    });
  });

  describe("tappable row is unchanged", () => {
    it("keeps its button role, accessible name, press handling and resting style", async () => {
      const onPress = jest.fn();
      const { getByTestId } = await render(<ListRow testID="tap" icon="glasses" title="Glasses" detail="Battery 82 percent" onPress={onPress} />);
      const row = getByTestId("tap");
      expect(row.props.accessibilityRole).toBe("button");
      expect(row.props.accessibilityLabel).toBe("Glasses. Battery 82 percent");
      expect(typeof row.props.onStartShouldSetResponder).toBe("function"); // touchable
      expect(styleOf(row).backgroundColor).toBe(colors.surface.card);
      fireEvent.press(row);
      expect(onPress).toHaveBeenCalledTimes(1);
    });
  });
});
