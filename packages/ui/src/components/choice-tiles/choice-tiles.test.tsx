import { classes, fireEvent, renderWithProviders, screen } from "../../test/render";
import { ChoiceTiles } from "./choice-tiles";

const TILES = [
  { value: "low", label: "Low", hint: "Log it" },
  { value: "high", label: "High", hint: "Can’t wait", icon: "siren" },
] as const;

describe("ChoiceTiles", () => {
  it("is a group of radios, each with its hint, and reports the one that is pressed", async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <ChoiceTiles
        label="How bad is it?"
        columns={{ base: 2 }}
        tiles={TILES}
        value="low"
        onChange={onChange}
        testID="bad"
      />,
    );
    expect(screen.getByLabelText("How bad is it?")).toBeOnTheScreen();
    const low = screen.getByRole("radio", { name: "Low, Log it" });
    expect(low).toBeChecked();
    expect(classes(low.props.className)).toContain("bg-highlight");
    const high = screen.getByTestId("bad-high");
    expect(classes(high.props.className)).toContain("bg-transparent");
    await fireEvent.press(high);
    expect(onChange).toHaveBeenCalledWith("high");
  });

  it("says what is wrong instead of its help", async () => {
    const tiles = { label: "About", columns: { base: 2 }, tiles: TILES, value: null };
    const help = { onChange: jest.fn(), helpText: "Pick one" };
    const { rerender } = await renderWithProviders(<ChoiceTiles {...tiles} {...help} />);
    expect(screen.getByText("Pick one")).toBeOnTheScreen();
    await rerender(
      <ChoiceTiles {...tiles} {...help} required errorText="Choose what it is about" />,
    );
    expect(screen.queryByText("Pick one")).toBeNull();
    expect(screen.getByText("Choose what it is about")).toBeOnTheScreen();
    expect(screen.getAllByLabelText("About, required").length).toBeGreaterThan(0);
  });
});
