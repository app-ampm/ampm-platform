import { VENUE_PHONE_REFUSAL, type ExternalVenue } from "@ampm/core";

import { checkVenue, draftFromVenue, venueBody, venueChanges } from "./venue-form";

const LAWN: ExternalVenue = {
  id: "018f0000-0000-7000-8000-0000000f0101",
  name: "Ghat Side Lawn",
  address: "Ghat Road, Udaipur",
  capacity: 400,
  notes: null,
  contact: { name: "Meera Joshi", phone: "+912942345678" },
};
const NEW = draftFromVenue(null);

describe("the form for a venue outside the hotels (D-311)", () => {
  it("needs a name and nothing else", () => {
    expect(checkVenue(NEW).name).toBe("Give the venue a name");
    expect(checkVenue({ ...NEW, name: "Lawn" })).toEqual({
      name: undefined,
      capacity: undefined,
      contactPhone: undefined,
    });
    expect(venueBody({ ...NEW, name: " Lawn " })).toEqual({
      name: "Lawn",
      address: null,
      capacity: null,
      contactName: null,
      contactPhone: null,
      notes: null,
    });
  });

  it.each(["0", "4.5", "about 400", "100001"])("takes no %s people", (capacity) => {
    expect(checkVenue({ ...NEW, name: "Lawn", capacity }).capacity).toBe(
      "Enter a whole number, such as 400",
    );
  });

  it("refuses a phone the server would", () => {
    const phoneOf = (contactPhone: string) => checkVenue({ ...NEW, contactPhone }).contactPhone;
    expect(phoneOf("12345")).toBe(VENUE_PHONE_REFUSAL);
    expect(phoneOf("0294 234 5678")).toBeUndefined();
  });

  it("sends only what an edit changed", () => {
    const opened = draftFromVenue(LAWN);
    expect(venueChanges(opened, LAWN)).toEqual({});
    expect(venueChanges({ ...opened, capacity: "350", contactName: "" }, LAWN)).toEqual({
      capacity: 350,
      contactName: null,
    });
  });
});
