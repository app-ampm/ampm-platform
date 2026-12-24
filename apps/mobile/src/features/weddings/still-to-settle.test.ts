import { stillToSettle } from "./still-to-settle";
import { weddingFixture } from "./weddings.test-utils";

describe("stillToSettle", () => {
  it("lists what a wedding being set up still needs", () => {
    expect(
      stillToSettle(
        weddingFixture({
          status: "setup",
          datesTentative: true,
          destination: null,
          primaryHotel: null,
          guestEstimate: null,
        }),
      ),
    ).toEqual({
      title: "Four things are still to settle",
      what: "The dates, the place, how many guests and the hotel.",
      fillIn: "Start with the dates",
      needsHotel: true,
    });
  });

  it("sends the hotel to its own tab, and everything else to the form", () => {
    const guests = weddingFixture({ status: "setup", guestEstimate: null });
    expect(stillToSettle(guests)).toMatchObject({ fillIn: "Fill it in", needsHotel: false });
    expect(stillToSettle({ ...guests, primaryHotel: null })).toMatchObject({
      what: "How many guests and the hotel.",
      fillIn: "Start with the guests",
      needsHotel: true,
    });
  });

  it("speaks of one thing as one", () => {
    expect(stillToSettle(weddingFixture({ status: "setup", primaryHotel: null }))).toEqual({
      title: "One thing is still to settle",
      what: "The hotel.",
      fillIn: null,
      needsHotel: true,
    });
  });

  it("says nothing once everything is there, or once it is past setting up", () => {
    expect(stillToSettle(weddingFixture({ status: "setup" }))).toBeNull();
    expect(stillToSettle(weddingFixture({ status: "planning", primaryHotel: null }))).toBeNull();
  });
});
