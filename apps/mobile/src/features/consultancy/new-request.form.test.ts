import {
  budgetErrors,
  dateErrors,
  EMPTY_REQUEST_DRAFT,
  isIsoDate,
  roomsError,
  toCreateRequest,
} from "./new-request.form";

const HOTEL_ID = "018f0000-0000-7000-8000-00000000beef";
/** Midnight has passed in India, so it is the 22nd there while UTC still says the 21st. */
const INDIA_22_DEC = new Date("2026-12-21T19:00:00.000Z");

describe("isIsoDate", () => {
  it("accepts real YYYY-MM-DD dates only, as the server's z.iso.date() does", () => {
    expect(isIsoDate("2027-02-14")).toBe(true);
    expect(isIsoDate("2027-02-30")).toBe(false);
    expect(isIsoDate("14-02-2027")).toBe(false);
    expect(isIsoDate("2027-2-14")).toBe(false);
  });
});

describe("dateErrors", () => {
  it("stays quiet until both dates are entered", () => {
    expect(dateErrors("2099-02-30", "")).toEqual({});
    expect(dateErrors("", "nonsense")).toEqual({});
  });

  it("names the field whose date is not real", () => {
    expect(dateErrors("2099-02-30", "2099-03-02")).toEqual({
      dateFrom: "Enter check-in as a real date, YYYY-MM-DD.",
    });
    expect(dateErrors("2099-02-14", "16/02/2099")).toEqual({
      dateFrom: undefined,
      dateTo: "Enter check-out as a real date, YYYY-MM-DD.",
    });
  });

  it("puts check-out before check-in on check-out", () => {
    expect(dateErrors("2099-02-16", "2099-02-14")).toEqual({
      dateTo: "Check-out must be on or after check-in.",
    });
    expect(dateErrors(" 2099-02-14 ", "2099-02-14")).toEqual({});
  });

  it("says a check-in day that has passed in India, and lets today stand (D-264)", () => {
    const passed = "This day has passed. Enter today or a later day.";
    expect(dateErrors("2026-12-21", "2026-12-24", INDIA_22_DEC)).toEqual({ dateFrom: passed });
    expect(dateErrors("2026-12-22", "2026-12-24", INDIA_22_DEC)).toEqual({});
    expect(dateErrors("2020-02-14", "2020-02-12", INDIA_22_DEC)).toEqual({
      dateFrom: passed,
      dateTo: "Check-out must be on or after check-in.",
    });
  });
});

describe("roomsError", () => {
  it("stays quiet for a blank or whole-number count and flags anything else", () => {
    expect(roomsError("")).toBeUndefined();
    expect(roomsError("   ")).toBeUndefined();
    expect(roomsError("40")).toBeUndefined();
    expect(roomsError("0")).toBeUndefined();
    expect(roomsError("-2")).toBe("Enter rooms as a whole number, or leave it blank.");
    expect(roomsError("3.5")).toBe("Enter rooms as a whole number, or leave it blank.");
    expect(roomsError("a few")).toBe("Enter rooms as a whole number, or leave it blank.");
  });
});

describe("budgetErrors", () => {
  it("stays quiet for blank or whole-rupee amounts and flags anything else", () => {
    expect(budgetErrors("", "")).toEqual({});
    expect(budgetErrors(" 500000 ", "800000")).toEqual({});
    expect(budgetErrors("3.5", "")).toEqual({
      budgetMin: "Enter a budget in whole rupees, or leave it blank.",
    });
  });

  it("flags an upper budget below the lower, on the upper field", () => {
    expect(budgetErrors("800000", "500000")).toEqual({
      budgetMax: "The upper budget must be at least the lower one.",
    });
    expect(budgetErrors("500000", "500000")).toEqual({});
  });
});

describe("toCreateRequest", () => {
  const filled = {
    ...EMPTY_REQUEST_DRAFT,
    dateFrom: " 2099-02-14 ",
    dateTo: "2099-02-16",
    guests: "120",
  };

  it("builds the CP-07 request from a complete form, trimming what was typed", () => {
    expect(
      toCreateRequest(HOTEL_ID, { ...filled, functions: "  Sangeet  ", datesFlexible: true }),
    ).toEqual({
      hotelId: HOTEL_ID,
      dateFrom: "2099-02-14",
      dateTo: "2099-02-16",
      datesFlexible: true,
      guestEstimate: 120,
      roomsRequired: null,
      budgetMin: null,
      budgetMax: null,
      functionsSummary: "Sangeet",
      contactPreference: null,
      notesClient: null,
    });
    expect(toCreateRequest(HOTEL_ID, filled)?.functionsSummary).toBeNull();
    expect(toCreateRequest(HOTEL_ID, filled)?.datesFlexible).toBe(false);
  });

  it("carries the optional rooms, contact preference and notes, trimmed", () => {
    expect(
      toCreateRequest(HOTEL_ID, {
        ...filled,
        rooms: " 40 ",
        contactPreference: "  WhatsApp after 6pm  ",
        notes: "  Sea-facing rooms please  ",
      }),
    ).toMatchObject({
      roomsRequired: 40,
      contactPreference: "WhatsApp after 6pm",
      notesClient: "Sea-facing rooms please",
    });
  });

  it("keeps a zero room count but sends blank optional fields as null", () => {
    expect(toCreateRequest(HOTEL_ID, { ...filled, rooms: "0" })?.roomsRequired).toBe(0);
    const bare = toCreateRequest(HOTEL_ID, filled);
    expect(bare?.roomsRequired).toBeNull();
    expect(bare?.contactPreference).toBeNull();
    expect(bare?.notesClient).toBeNull();
  });

  it("holds the request back until the dates are valid and in order and someone is coming", () => {
    expect(toCreateRequest(HOTEL_ID, EMPTY_REQUEST_DRAFT)).toBeNull();
    expect(toCreateRequest(HOTEL_ID, { ...filled, guests: "0" })).toBeNull();
    expect(toCreateRequest(HOTEL_ID, { ...filled, guests: "many" })).toBeNull();
    expect(toCreateRequest(HOTEL_ID, { ...filled, dateTo: "2099-02-13" })).toBeNull();
    expect(toCreateRequest(HOTEL_ID, { ...filled, dateFrom: "2099-02-30" })).toBeNull();
    expect(toCreateRequest(HOTEL_ID, { ...filled, dateFrom: "2020-02-14" })).toBeNull();
  });

  it("holds the request back when a rooms count was typed but is not a whole number", () => {
    expect(toCreateRequest(HOTEL_ID, { ...filled, rooms: "-2" })).toBeNull();
    expect(toCreateRequest(HOTEL_ID, { ...filled, rooms: "3.5" })).toBeNull();
    expect(toCreateRequest(HOTEL_ID, { ...filled, rooms: "a few" })).toBeNull();
  });

  it("carries the budget range as wire money in paise", () => {
    expect(
      toCreateRequest(HOTEL_ID, { ...filled, budgetMin: " 500000 ", budgetMax: "800000" }),
    ).toMatchObject({
      budgetMin: { minor: 50000000, currency: "INR" },
      budgetMax: { minor: 80000000, currency: "INR" },
    });
  });

  it("allows a one-sided budget and sends a blank budget as null", () => {
    expect(toCreateRequest(HOTEL_ID, { ...filled, budgetMax: "800000" })).toMatchObject({
      budgetMin: null,
      budgetMax: { minor: 80000000, currency: "INR" },
    });
    const bare = toCreateRequest(HOTEL_ID, filled);
    expect(bare?.budgetMin).toBeNull();
    expect(bare?.budgetMax).toBeNull();
  });

  it("holds the request back for a non-number or inverted budget", () => {
    expect(toCreateRequest(HOTEL_ID, { ...filled, budgetMin: "3.5" })).toBeNull();
    expect(toCreateRequest(HOTEL_ID, { ...filled, budgetMax: "lots" })).toBeNull();
    expect(
      toCreateRequest(HOTEL_ID, { ...filled, budgetMin: "800000", budgetMax: "500000" }),
    ).toBeNull();
  });
});
