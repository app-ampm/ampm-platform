import { renderWithProviders, screen } from "../../test/render";
import { Text } from "../text";
import { Section } from "./section";

describe("Section", () => {
  it("heads its part of the page, with the way on beside the title and a line under it", async () => {
    await renderWithProviders(
      <Section
        title="Extra help from AMPM"
        lead="Some help costs extra."
        trailing={<Text>See all</Text>}
      >
        <Text>Rate negotiation</Text>
      </Section>,
    );
    const title = screen.getByRole("header", { name: "Extra help from AMPM" });
    expect(String(title.props.className)).toContain("lg:text-4xl");
    expect(title.parent?.children).toContain(screen.getByText("See all"));
    expect(screen.getByText("Some help costs extra.")).toBeOnTheScreen();
    expect(screen.getByText("Rate negotiation")).toBeOnTheScreen();
  });

  it("is as large as a page's own title on a page read from top to bottom, and still a part", async () => {
    await renderWithProviders(<Section title="The venues, to scale" size="lg" lead="Each one." />);
    const title = screen.getByRole("header", { name: "The venues, to scale" });
    expect(String(title.props.className)).toContain("lg:text-6xl");
    expect(title).toHaveProp("aria-level", 2);
  });

  it("stands with a title alone", async () => {
    await renderWithProviders(<Section title="Payments" testID="payments" />);
    expect(screen.getByTestId("payments")).toBeOnTheScreen();
  });
});
