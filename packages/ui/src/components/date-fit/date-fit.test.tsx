import { renderWithProviders, screen } from "../../test/render";
import { DateFit } from "./date-fit";

const NIGHTS = { from: "2027-11-19", to: "2027-11-21", earliest: "2027-01-01" } as const;

describe("DateFit", () => {
  it("reads as one sentence, with what its two looks mean under it", async () => {
    await renderWithProviders(<DateFit {...NIGHTS} isFlexible />);
    expect(
      screen.getByLabelText(
        "Your three nights, 19 to 21 November 2027. A few days either side would also work.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText("Your three nights")).toBeOnTheScreen();
    expect(screen.getByText("Would also work")).toBeOnTheScreen();
    expect(screen.getByText("19")).toBeOnTheScreen();
  });

  it("says nothing of other days when the dates can’t move", async () => {
    await renderWithProviders(<DateFit {...NIGHTS} to="2027-11-19" isFlexible={false} />);
    expect(screen.getByLabelText("Your night, 19 November 2027.")).toBeOnTheScreen();
    expect(screen.queryByText("Would also work")).toBeNull();
  });

  it("draws nothing until there are dates", async () => {
    await renderWithProviders(<DateFit {...NIGHTS} from="" isFlexible testID="fit" />);
    expect(screen.queryByTestId("fit")).toBeNull();
  });
});
