import { renderWithProviders, screen } from "../../test/render";
import { Stat } from "./stat";
import { statStyles, statValueSize } from "./stat.styles";

describe("Stat", () => {
  it("reads as one phrase, not as a heading", async () => {
    await renderWithProviders(
      <Stat label="Live weddings" value={18} caption="3 with functions this week" />,
    );
    expect(screen.getByLabelText("Live weddings: 18 3 with functions this week")).toBeOnTheScreen();
    expect(screen.queryByRole("header")).toBeNull();
    expect(screen.getByText("Live weddings")).toBeOnTheScreen();
    expect(screen.getByText("18")).toBeOnTheScreen();
    expect(screen.getByText("3 with functions this week")).toBeOnTheScreen();
  });

  it("drops the caption when there is none, and takes an explicit label", async () => {
    await renderWithProviders(
      <>
        <Stat label="Tasks due today" value="12" testID="tasks" />
        <Stat label="Days left" value={18} accessibilityLabel="18 days of discovery left" />
      </>,
    );
    expect(screen.getByLabelText("Tasks due today: 12")).toBeOnTheScreen();
    expect(screen.getByTestId("tasks").children).toHaveLength(2);
    expect(screen.getByLabelText("18 days of discovery left")).toBeOnTheScreen();
  });

  it("sets the number in Cormorant Garamond, in the accent for countdowns", async () => {
    await renderWithProviders(
      <Stat label="Wedding" value={98} caption="days to go" tone="accent" size="lg" />,
    );
    const number = String(screen.getByText("98").props.className);
    expect(number).toContain("font-display");
    expect(number).toContain("text-accent");
    expect(number).toContain("text-6xl");
    expect(String(screen.getByText("Wedding").props.className)).toContain("text-muted");
    expect(String(screen.getByText("days to go").props.className)).toContain("text-muted");
  });

  it("sizes the KPI number at 44 and peacock at display size only", async () => {
    await renderWithProviders(<Stat label="Ready" value="10 / 10" tone="highlight" />);
    const number = String(screen.getByText("10 / 10").props.className);
    expect(number).toContain(statValueSize.md);
    expect(number).not.toContain("text-6xl");
    expect(number).toContain("text-accent");
  });

  it("strengthens the label and caption when told, for a card in colour", async () => {
    await renderWithProviders(
      <Stat label="Hotel discovery" value={18} caption="days left" detailTone="body" />,
    );
    for (const text of ["Hotel discovery", "days left"]) {
      const names = String(screen.getByText(text).props.className).split(" ");
      expect(names).toContain("text-body");
      expect(names).not.toContain("text-muted");
    }
  });

  it("centres the whole column", async () => {
    expect(statStyles({ align: "center" })).toContain("items-center");
    expect(statStyles({})).toContain("items-start");
    await renderWithProviders(
      <Stat label="Guests" value={251} align="center" caption="attending" />,
    );
    expect(String(screen.getByText("251").props.className)).toContain("text-center");
    expect(String(screen.getByText("attending").props.className)).toContain("text-center");
  });
});
