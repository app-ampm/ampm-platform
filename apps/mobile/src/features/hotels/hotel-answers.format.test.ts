import type { HotelEnquiryClientView } from "@ampm/core";

import { datesAsked, fitQuestion, hotelAnswers, roomTotals } from "./hotel-answers.format";
import { BALLROOM, SUITE, TERRACE } from "./hotel-page.fixtures";
import { detailFixture } from "./hotels.test-utils";

const HOTEL = detailFixture({ venues: [BALLROOM, TERRACE], rooms: [SUITE] });
const answer = (...args: Parameters<typeof hotelAnswers>) =>
  Object.fromEntries(hotelAnswers(...args).map((one) => [one.key, one]));
const enquiry = (status: HotelEnquiryClientView["status"]) =>
  ({ status }) as HotelEnquiryClientView;

describe("whether everyone fits for dinner", () => {
  it("names the venues that seat them all, and one that only holds them standing", () => {
    const lawn = { ...BALLROOM, id: "lawn", name: "The Lawn", capacityBanquet: 350 };
    expect(answer({ ...HOTEL, venues: [lawn, BALLROOM, TERRACE] }, 160, null)["dinner"]).toEqual({
      key: "dinner",
      state: "yes",
      title: "Everyone fits for dinner in two venues",
      text: "The Durbar Ballroom seats 500 and The Lawn 350. The Lake Terrace holds all 160 standing.",
    });
    expect(answer(HOTEL, 300, null)["dinner"]).toMatchObject({
      title: "Everyone fits for dinner in one venue",
      text: "The Durbar Ballroom seats 500.",
    });
  });

  it("does not call it dinner for all where they only all fit standing", () => {
    expect(answer(HOTEL, 700, null)["dinner"]).toMatchObject({
      state: "partly",
      title: "Everyone fits standing, not seated",
      text: "The Durbar Ballroom holds 900. The most it seats is 500.",
    });
    expect(answer({ ...HOTEL, venues: [TERRACE] }, 150, null)["dinner"]).toMatchObject({
      title: "Everyone fits standing",
      text: "The Lake Terrace holds 180.",
    });
  });

  it("says plainly when it is too small, with the most it takes", () => {
    expect(answer(HOTEL, 1200, null)["dinner"]).toMatchObject({
      state: "partly",
      title: "Too small for all 1,200",
      text: "The largest venue, The Durbar Ballroom, seats 500.",
    });
    expect(answer({ ...HOTEL, venues: [TERRACE] }, 1200, null)["dinner"]?.text).toBe(
      "The largest venue, The Lake Terrace, holds 180 standing.",
    );
  });

  it("says how many it takes while nobody has said how many are coming, and nothing when unsaid", () => {
    expect(answer(HOTEL, null, null)["dinner"]).toMatchObject({
      state: "open",
      title: "Seats up to 500 for dinner",
      text: "The Durbar Ballroom seats the most. The Durbar Ballroom holds 900 standing.",
    });
    expect(answer({ ...HOTEL, venues: [TERRACE] }, null, null)["dinner"]?.title).toBe(
      "Holds up to 180 standing",
    );
    const silent = { ...TERRACE, capacityReception: null };
    expect(answer({ ...HOTEL, venues: [silent] }, 160, null)["dinner"]).toBeUndefined();
    expect(answer({ ...HOTEL, venues: [] }, null, null)["dinner"]).toBeUndefined();
  });
});

describe("whether everyone sleeps there", () => {
  it("adds up what each category sleeps", () => {
    expect(answer(HOTEL, 60, null)["sleep"]).toMatchObject({
      state: "yes",
      title: "Everyone can sleep here",
      text: "The 24 rooms sleep 72.",
    });
    expect(answer(HOTEL, 160, null)["sleep"]).toMatchObject({
      state: "partly",
      title: "About 72 can sleep here",
      text: "The 24 rooms sleep 72, so plan for 88 guests at a hotel nearby.",
    });
    expect(answer(HOTEL, null, null)["sleep"]).toMatchObject({
      state: "open",
      text: "In 24 rooms.",
    });
  });

  it("guesses no number the hotel has not given", () => {
    const rooms = [SUITE, { ...SUITE, id: "two", maxOccupancy: null }];
    expect(roomTotals({ rooms, totalRooms: 84 })).toEqual({ rooms: 48, sleeps: null });
    expect(answer({ ...HOTEL, rooms }, 160, null)["sleep"]).toMatchObject({
      state: "open",
      title: "48 rooms",
      text: "The hotel hasn’t said how many they sleep.",
    });
    expect(roomTotals({ rooms: [{ ...SUITE, roomCount: null }], totalRooms: 84 }).rooms).toBe(84);
    expect(roomTotals({ rooms: [], totalRooms: null })).toEqual({ rooms: null, sleeps: null });
    expect(answer({ ...HOTEL, rooms: [], totalRooms: null }, 160, null)["sleep"]).toBeUndefined();
  });
});

describe("their dates", () => {
  const DATES = "19 to 21 November 2027";

  it("asks for them until the hotel has been asked, and is left out for whoever may not ask", () => {
    expect(answer(HOTEL, 160, datesAsked(DATES, undefined, ""))["dates"]).toEqual({
      key: "dates",
      state: "open",
      title: "Your dates aren’t checked yet",
      text: "Ask us about 19 to 21 November 2027. We speak to the hotel for you.",
    });
    expect(answer(HOTEL, 160, datesAsked(null, undefined, ""))["dates"]?.text).toContain(
      "Ask us about your dates.",
    );
    expect(answer(HOTEL, 160, null)["dates"]).toBeUndefined();
  });

  it.each([
    ["awaiting_hotel", "open", "You asked about your dates"],
    ["response_received", "yes", "Your dates are free"],
    ["confirmed", "yes", "This is your hotel"],
    ["closed", "open", "Your enquiry is closed"],
  ] as const)("says where an enquiry that is %s stands", (status, state, title) => {
    const asked = datesAsked(DATES, enquiry(status), "We asked on 2 Dec.");
    expect(answer(HOTEL, 160, asked)["dates"]).toMatchObject({
      state,
      title,
      text: "We asked on 2 Dec.",
    });
  });

  it("does not say twice that the hotel has their dates", () => {
    const line = "They have your dates. Reply to see the price.";
    expect(datesAsked(DATES, enquiry("response_received"), line).line).toBe(
      "Reply to see the price.",
    );
  });
});

describe("fitQuestion", () => {
  it("counts the guests once they are known", () => {
    expect(fitQuestion(1260)).toBe("Will 1,260 of you fit?");
    expect(fitQuestion(null)).toBe("Will you all fit?");
  });
});
