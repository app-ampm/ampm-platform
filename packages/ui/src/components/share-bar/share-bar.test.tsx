import { classes, renderWithProviders, screen } from "../../test/render";
import { ShareBar, type SharePart } from "./share-bar";

const PAID: SharePart = {
  key: "paid",
  value: 50,
  tone: "highlight",
  label: "Paid, ₹50 L",
  spoken: "Paid, ₹50,00,000",
};
const OPEN: SharePart = { key: "open", value: 25, tone: "empty", label: "Not decided, ₹25 L" };

describe("ShareBar", () => {
  it("draws each part as wide as its share", async () => {
    await renderWithProviders(<ShareBar parts={[PAID, OPEN]} testID="bar" />);
    const [paid, open] = ["bar-paid", "bar-open"].map((id) =>
      screen.getByTestId(id, { includeHiddenElements: true }),
    );
    expect(paid).toHaveStyle({ flexGrow: 50, flexBasis: 0 });
    expect(open).toHaveStyle({ flexGrow: 25, flexBasis: 0 });
  });

  it("says each part in words, in full where the words are shortened", async () => {
    await renderWithProviders(<ShareBar parts={[PAID, OPEN]} />);
    expect(screen.getByText("Paid, ₹50 L")).toBeOnTheScreen();
    expect(screen.getByLabelText("Paid, ₹50,00,000")).toBeOnTheScreen();
    expect(screen.getByLabelText("Not decided, ₹25 L")).toBeOnTheScreen();
  });

  it("gives each part half a phone's line, unless their words are short", async () => {
    await renderWithProviders(<ShareBar parts={[PAID]} />);
    const inHalves = () => classes(screen.getByLabelText("Paid, ₹50,00,000").props.className);
    expect(inHalves()).toContain("w-1/2");
    await screen.rerender(<ShareBar hasShortWords parts={[PAID]} />);
    expect(inHalves()).not.toContain("w-1/2");
  });

  it("leaves out a part there is none of, and all of itself with no part", async () => {
    await renderWithProviders(<ShareBar parts={[PAID, { ...OPEN, value: 0 }]} testID="bar" />);
    expect(screen.queryByText("Not decided, ₹25 L")).toBeNull();
    await screen.rerender(<ShareBar parts={[]} testID="bar" />);
    expect(screen.queryByTestId("bar")).toBeNull();
  });
});
