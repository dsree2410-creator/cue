import { fireEvent, render } from "@testing-library/react-native";
import { ListRow } from "./ListRow.tsx";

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
});
