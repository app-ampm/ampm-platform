import { fireEvent, renderWithProviders, screen, within } from "../../test/render";
import { CompareFoot, CompareKey, CompareValue } from "./compare-parts";
import type { CompareCell } from "./hotel-compare.format";

const CELL: CompareCell = {
  hotelId: "one",
  text: "₹18–24K",
  full: "₹18,000–24,000",
  spoken: "₹18,000 to ₹24,000 a night",
  isBest: false,
  isOld: false,
};
const show = (cell: CompareCell, look: "full" | "short" = "short") =>
  renderWithProviders(
    <CompareValue hotelName="Amber Haveli" label="Room, a night" cell={cell} look={look} />,
  );
const HIDDEN = { includeHiddenElements: true } as const;

describe("CompareValue", () => {
  it("gives the amount short on a phone and in full at a desk, and speaks it in full on both", async () => {
    await show(CELL);
    const label = "Amber Haveli, Room, a night: ₹18,000 to ₹24,000 a night";
    expect(within(screen.getByLabelText(label)).getByText("₹18–24K", HIDDEN)).toBeTruthy();
    await screen.unmount();
    await show(CELL, "full");
    expect(within(screen.getByLabelText(label)).getByText("₹18,000–24,000", HIDDEN)).toBeTruthy();
  });

  it("marks the best with a tick as well as in words, and an old rate with neither", async () => {
    const hasTick = () => JSON.stringify(screen.toJSON()).includes("RNSVGSvgView");
    await show({ ...CELL, isBest: true });
    expect(screen.getByLabelText(/, the best of these$/)).toBeOnTheScreen();
    expect(hasTick()).toBe(true);
    await screen.unmount();
    await show({ ...CELL, isOld: true });
    expect(screen.queryByLabelText(/, the best of these$/)).toBeNull();
    expect(hasTick()).toBe(false);
  });
});

describe("CompareKey", () => {
  it("says what the tick means, and switches to the differences", async () => {
    const onChange = jest.fn();
    await renderWithProviders(<CompareKey isOnly={false} onChange={onChange} />);
    expect(
      screen.getByText("The best on each line. Old rates can’t win a tick."),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("switch", { name: "Only show differences" }));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe("CompareFoot", () => {
  it("explains the short amounts only where they are used", async () => {
    await renderWithProviders(<CompareFoot look="short" />);
    expect(screen.getByText(/^K is thousand and L is lakh\. Costs are ranges/)).toBeOnTheScreen();
    await screen.unmount();
    await renderWithProviders(<CompareFoot look="full" />);
    expect(screen.getByText(/^Costs are ranges, not quotes/)).toBeOnTheScreen();
  });
});
