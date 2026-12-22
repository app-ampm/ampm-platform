import { isDraftChanged, rebaseDraft } from "./hotel-profile-draft";
import { draftFromHotel } from "./hotel-profile.form";
import { hotelStaffViewFixture } from "./hotels-admin.test-utils";

const opened = draftFromHotel(hotelStaffViewFixture({ totalRooms: 120, cuisines: ["Indian"] }));

describe("isDraftChanged", () => {
  it("is false for a form as it opened, for a hotel and for a new one", () => {
    expect(isDraftChanged(opened, opened)).toBe(false);
    expect(isDraftChanged(draftFromHotel(null), draftFromHotel(null))).toBe(false);
  });

  it("is true once anything differs, an entry no save would take included", () => {
    expect(isDraftChanged({ ...opened, brand: "Example Collection" }, opened)).toBe(true);
    expect(isDraftChanged({ ...opened, totalRooms: "many" }, opened)).toBe(true);
    expect(isDraftChanged({ ...opened, cuisines: ["Indian", "Asian"] }, opened)).toBe(true);
  });

  it("is false again once a change is taken back", () => {
    expect(isDraftChanged({ ...opened, cuisines: ["Indian"] }, opened)).toBe(false);
  });
});

describe("rebaseDraft", () => {
  it("keeps what was typed, and takes the newer value of everything else", () => {
    const typed = { ...opened, brand: "Example Collection" };
    const newer = { ...opened, brand: "From an import", totalRooms: "140" };
    expect(rebaseDraft(typed, opened, newer)).toEqual({
      ...opened,
      brand: "Example Collection",
      totalRooms: "140",
    });
  });
});
