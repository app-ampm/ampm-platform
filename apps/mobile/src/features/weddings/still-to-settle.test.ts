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
      what: "The dates, the place, the hotel and how many guests.",
      action: "Fill them in",
    });
  });

  it("speaks of one thing as one", () => {
    expect(stillToSettle(weddingFixture({ status: "setup", primaryHotel: null }))).toEqual({
      title: "One thing is still to settle",
      what: "The hotel.",
      action: "Fill it in",
    });
  });

  it("says nothing once everything is there, or once it is past setting up", () => {
    expect(stillToSettle(weddingFixture({ status: "setup" }))).toBeNull();
    expect(stillToSettle(weddingFixture({ status: "planning", primaryHotel: null }))).toBeNull();
  });
});
