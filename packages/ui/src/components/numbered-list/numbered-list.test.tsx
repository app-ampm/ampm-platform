import { renderWithProviders, screen } from "../../test/render";
import { NumberedList } from "./numbered-list";

describe("NumberedList", () => {
  it("reads each thing with its number and what it says about it", async () => {
    await renderWithProviders(
      <NumberedList
        items={[
          { key: "place", title: "Pick a place", detail: "Udaipur or Jaipur." },
          { key: "ask", title: "Ask about your dates" },
        ]}
      />,
    );
    expect(screen.getByLabelText("1. Pick a place. Udaipur or Jaipur.")).toBeOnTheScreen();
    expect(screen.getByLabelText("2. Ask about your dates")).toBeOnTheScreen();
  });

  it("draws no rules between things that stand on a card already", async () => {
    const items = [{ key: "a", title: "We ask the hotel" }];
    const { rerender } = await renderWithProviders(<NumberedList items={items} />);
    const drawn = () => JSON.stringify(screen.toJSON());
    expect(drawn()).toContain("border-subtle");
    await rerender(<NumberedList look="plain" items={items} />);
    expect(drawn()).not.toContain("border-subtle");
    expect(screen.getByLabelText("1. We ask the hotel")).toBeOnTheScreen();
  });
});
