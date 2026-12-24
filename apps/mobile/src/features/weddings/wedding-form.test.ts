import {
  checkDraft,
  clientAgreement,
  clientDates,
  createBody,
  draftFromWedding,
  isDraftChanged,
  updateBody,
  withClient,
  withHotel,
  withPlace,
  type WeddingDraft,
} from "./wedding-form";
import {
  AGREEMENT_ID,
  CLIENT_ID,
  ENQUIRY_ID,
  HOTEL_ID,
  JAIPUR_ID,
  PRIYA_ID,
  SAVED_ID,
  setupFixture,
  weddingFixture,
} from "./weddings.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");
const BLANK = draftFromWedding(null);
const SHARMA = { id: CLIENT_ID, name: "The Sharma wedding" };
const VERMA = { id: "018f0000-0000-7000-8000-0000000e0012", name: "The Verma wedding" };

const filled = (overrides: Partial<WeddingDraft> = {}): WeddingDraft => ({
  ...BLANK,
  client: SHARMA,
  name: "Ananya & Kabir",
  dateFrom: "2027-02-12",
  dateTo: "2027-02-14",
  leadId: PRIYA_ID,
  ...overrides,
});

describe("choosing the client", () => {
  it("names the wedding after them, unless someone wrote a name", () => {
    expect(withClient(BLANK, SHARMA, undefined)).toMatchObject({
      client: SHARMA,
      name: SHARMA.name,
    });
    expect(withClient(filled(), VERMA, undefined)).not.toHaveProperty("name");
    expect(withClient(filled({ name: SHARMA.name }), VERMA, undefined).name).toBe(VERMA.name);
    expect(withClient(filled({ name: SHARMA.name }), null, undefined).name).toBe("");
  });

  it("takes the last client's dates and choices away with them, but not dates someone wrote", () => {
    const draft = filled({ agreementId: AGREEMENT_ID, leftOut: [SAVED_ID] });
    expect(withClient(draft, VERMA, setupFixture())).toMatchObject({
      dateFrom: "",
      dateTo: "",
      agreementId: null,
      leftOut: [],
    });
    const own = withClient(filled({ dateTo: "2027-02-15" }), VERMA, setupFixture());
    expect(own).not.toHaveProperty("dateFrom");
  });

  it("fills in their rough dates only while there are none, and only while they are to come", () => {
    const dates = { dateFrom: "2027-02-12", dateTo: "2027-02-14" };
    expect(clientDates(BLANK, setupFixture(), NOW)).toEqual(dates);
    expect(clientDates({ ...BLANK, dateFrom: "2027-03-01" }, setupFixture(), NOW)).toEqual({});
    expect(clientDates(BLANK, setupFixture(), new Date("2027-02-15T06:30:00.000Z"))).toEqual({});
    expect(clientDates(BLANK, setupFixture({ tentativeDateTo: null }), NOW)).toEqual({});
  });
});

describe("the agreement it is planned under (D-344)", () => {
  const [theirs] = setupFixture().serviceAgreements;
  const withAgreements = (...statuses: ("sent" | "accepted" | "active")[]) =>
    setupFixture({
      serviceAgreements: statuses.map((status, index) => ({
        id: index === 0 ? AGREEMENT_ID : ENQUIRY_ID,
        serviceName: "Full management",
        status,
      })),
    });

  it("is the only one they have said yes to", () => {
    expect(theirs?.id).toBe(AGREEMENT_ID);
    expect(clientAgreement(BLANK, setupFixture())).toEqual({ agreementId: AGREEMENT_ID });
    expect(clientAgreement(BLANK, withAgreements("accepted", "sent"))).toEqual({
      agreementId: AGREEMENT_ID,
    });
  });

  it("is left to somebody to choose where there are two, or none they have said yes to", () => {
    expect(clientAgreement(BLANK, withAgreements("accepted", "active"))).toEqual({});
    expect(clientAgreement(BLANK, withAgreements("sent"))).toEqual({});
    expect(clientAgreement({ ...BLANK, agreementId: ENQUIRY_ID }, setupFixture())).toEqual({});
  });
});

describe("the place and the hotel", () => {
  const hotel = { id: HOTEL_ID, name: "Raj Niwas Palace", destinationId: JAIPUR_ID };

  it("a hotel says the place, when nobody has", () => {
    expect(withHotel(BLANK, hotel)).toEqual({ hotel, destinationId: JAIPUR_ID });
    expect(withHotel({ ...BLANK, destinationId: "goa" }, hotel).destinationId).toBe("goa");
  });

  it("another place drops a hotel that is somewhere else", () => {
    expect(withPlace({ ...BLANK, hotel }, "goa")).toEqual({ destinationId: "goa", hotel: null });
    expect(withPlace({ ...BLANK, hotel }, JAIPUR_ID)).toEqual({ destinationId: JAIPUR_ID });
  });
});

describe("what a new wedding sends", () => {
  it("leaves out which records come along while they all do", () => {
    const body = createBody(filled({ name: " Ananya & Kabir ", guests: " 350 " }), setupFixture());
    expect(body).toMatchObject({
      accountId: CLIENT_ID,
      name: "Ananya & Kabir",
      projectLeadUserId: PRIYA_ID,
      datesTentative: true,
      guestEstimate: 350,
      primaryHotelId: null,
    });
    expect(body).not.toHaveProperty("link");
  });

  it("names the ones that come once any is left behind", () => {
    expect(createBody(filled({ leftOut: [SAVED_ID] }), setupFixture())?.link).toEqual({
      savedHotelIds: [],
      enquiryIds: [ENQUIRY_ID],
      serviceAgreementIds: [AGREEMENT_ID],
    });
  });

  it("is nothing without a client or someone to run it", () => {
    expect(createBody(filled({ client: null }), undefined)).toBeNull();
    expect(createBody(filled({ leadId: null }), undefined)).toBeNull();
  });
});

describe("what an edit sends", () => {
  const opened = draftFromWedding(weddingFixture({ internalNotes: "Lake side" }));

  it("is only what changed", () => {
    expect(isDraftChanged(opened, opened)).toBe(false);
    expect(updateBody(opened, opened)).toEqual({});
    expect(updateBody({ ...opened, guests: "400", guestsConfirmed: true }, opened)).toEqual({
      guestEstimate: 400,
      guestEstimateConfirmed: true,
    });
  });

  it("clears what was emptied", () => {
    expect(updateBody({ ...opened, guests: "", notes: " " }, opened)).toEqual({
      guestEstimate: null,
      internalNotes: null,
    });
  });
});

describe("checkDraft", () => {
  it("asks for the client, a name, the dates and who runs it", () => {
    expect(checkDraft(BLANK, true, NOW)).toEqual({
      accountId: "Choose the client",
      name: "Give the wedding a name",
      dateFrom: "Enter the first day",
      dateTo: "Enter the last day",
      projectLeadUserId: "Choose who runs it",
    });
    expect(checkDraft(filled(), true, NOW)).toEqual({});
  });

  it("refuses days the wrong way round, and a new wedding that is already over", () => {
    expect(checkDraft(filled({ dateTo: "2027-02-11" }), true, NOW).dateTo).toBe(
      "The last day can’t be before the first day",
    );
    const over = filled({ dateFrom: "2026-11-04", dateTo: "2026-11-05" });
    expect(checkDraft(over, true, NOW).dateTo).toContain("has passed");
    expect(checkDraft(over, false, NOW)).toEqual({});
  });

  it.each(["abc", "-5", "3.5", "100001"])("refuses %s guests", (guests) => {
    expect(checkDraft(filled({ guests }), true, NOW).guestEstimate).toContain("whole number");
  });
});
