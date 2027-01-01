import { renderWithProviders, screen } from "../../test/render";
import { HotelVerifiedLine } from "./hotel-verified-line";
import { detailFixture } from "./hotels.test-utils";

describe("HotelVerifiedLine (decision 14)", () => {
  it("says when AMPM last checked the hotel's details", async () => {
    const hotel = detailFixture({ lastVerifiedAt: "2026-12-01T06:30:00.000Z" });
    await renderWithProviders(<HotelVerifiedLine hotel={hotel} />);
    expect(screen.getByText("Details checked by AMPM on 1 December 2026")).toBeOnTheScreen();
  });

  it("claims nothing for a hotel AMPM has not checked", async () => {
    await renderWithProviders(
      <HotelVerifiedLine hotel={detailFixture({ lastVerifiedAt: null })} />,
    );
    expect(screen.queryByTestId("hotel-verified")).toBeNull();
  });
});
