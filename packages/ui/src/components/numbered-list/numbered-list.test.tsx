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
});
