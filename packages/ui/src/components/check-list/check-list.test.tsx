import { renderWithProviders, screen } from "../../test/render";
import { CheckList } from "./check-list";

describe("CheckList", () => {
  it("says each thing on its own line, ruled above, between and below", async () => {
    await renderWithProviders(<CheckList items={["Save them", "Compare them"]} testID="you-can" />);
    expect(screen.getByText("Save them")).toBeOnTheScreen();
    expect(screen.getByText("Compare them")).toBeOnTheScreen();
    expect(String(screen.getByTestId("you-can").props.className)).toContain("border-b");
  });

  it("is larger where the list is what the page is about", async () => {
    await renderWithProviders(<CheckList size="lg" icon="lock" items={["Every other hotel"]} />);
    expect(String(screen.getByText("Every other hotel").props.className)).toContain("text-lg");
  });
});
