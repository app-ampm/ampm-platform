import { SAMPLE_PRICE } from "../../stories/fixtures/sample-price";
import { renderWithProviders, screen } from "../../test/render";
import { PriceBar } from "./price-bar";

const hidden = { includeHiddenElements: true } as const;

describe("PriceBar", () => {
  it("draws the bar and the lines in the same order, each part as wide as its share", async () => {
    await renderWithProviders(<PriceBar parts={SAMPLE_PRICE} testID="price" />);
    const bar = screen.getByTestId("price-bar", hidden);
    expect(bar.children).toHaveLength(SAMPLE_PRICE.length);
    expect(JSON.stringify(screen.toJSON())).toContain(
      `"flexGrow":${SAMPLE_PRICE[0]?.amount.minor}`,
    );
    const lines = screen.getAllByLabelText(/, ₹/);
    expect(lines.map(({ props }) => String(props.accessibilityLabel).split(",")[0])).toEqual(
      SAMPLE_PRICE.map(({ label }) => label),
    );
    expect(screen.getByLabelText("Service charge, 10%, ₹7,94,200")).toBeOnTheScreen();
  });

  it("needs no bar for a price of one part", async () => {
    await renderWithProviders(<PriceBar parts={SAMPLE_PRICE.slice(0, 1)} testID="price" />);
    expect(screen.queryByTestId("price-bar", hidden)).toBeNull();
    expect(screen.getByText("Rooms")).toBeOnTheScreen();
  });

  it("lists the parts without a bar or its squares where only the figures are wanted", async () => {
    await renderWithProviders(<PriceBar parts={SAMPLE_PRICE} hasBar={false} testID="price" />);
    expect(screen.queryByTestId("price-bar", hidden)).toBeNull();
    expect(screen.getAllByLabelText(/, ₹/)).toHaveLength(SAMPLE_PRICE.length);
  });

  it("leaves a part that costs nothing out of the bar, not out of the lines", async () => {
    const [rooms, food] = SAMPLE_PRICE;
    if (!rooms || !food) throw new Error("the sample price has parts");
    const free = { ...food, amount: { ...food.amount, minor: 0 } };
    await renderWithProviders(<PriceBar parts={[rooms, free]} testID="price" />);
    expect(screen.getByTestId("price-bar", hidden).children).toHaveLength(1);
    expect(screen.getByText("Food")).toBeOnTheScreen();
  });
});
