import type { WeddingDetailsView } from "@ampm/core";

import {
  afterSending,
  askedHotelLine,
  functionsFrom,
  functionsText,
  helpMeChooseMessage,
  hotelIdsFrom,
  initialTarget,
  knownRequest,
  othersSummary,
  requestNeeds,
  requestReady,
  saysMore,
  serviceNames,
  serviceNote,
  stateFromDraft,
  toAssistanceRequest,
  toggleFunction,
  toggleHotel,
  toggleService,
  type AssistanceRequestState,
} from "./assistance-request.form";
import { ENQUIRY, HOTEL } from "./consultancy.fixtures";
import { EMPTY_REQUEST_DRAFT } from "./new-request.form";

const DRAFT = {
  ...EMPTY_REQUEST_DRAFT,
  dateFrom: "2099-02-14",
  dateTo: "2099-02-16",
  guests: "120",
};
const STATE: AssistanceRequestState = {
  target: { kind: "hotels", hotelIds: ["h1", "h2"] },
  services: ["availability_check"],
  functions: [],
  draft: DRAFT,
};

describe("who the request is for", () => {
  it("reads hotel ids from the route once each, capped at six", () => {
    expect(hotelIdsFrom("a,b,a", "c")).toEqual(["a", "b", "c"]);
    expect(hotelIdsFrom(undefined, undefined)).toEqual([]);
    expect(hotelIdsFrom("1,2,3,4,5,6,7")).toHaveLength(6);
  });

  it("starts on help me choose only with a destination and no hotel", () => {
    expect(initialTarget([], "d1")).toEqual({ kind: "choose", destinationId: "d1" });
    expect(initialTarget(["h1"], "d1")).toEqual({ kind: "hotels", hotelIds: ["h1"] });
  });

  it("adds and removes a hotel, never past six", () => {
    expect(toggleHotel(["a"], "a")).toEqual([]);
    expect(toggleHotel(["1", "2", "3", "4", "5", "6"], "7")).toHaveLength(6);
  });
});

describe("what is still missing", () => {
  it("names each thing in one sentence, and nothing once it can go", () => {
    expect(requestNeeds(STATE)).toBeNull();
    expect(requestNeeds({ ...STATE, draft: { ...DRAFT, guests: "" } })).toBe(
      "Add how many guests are coming to send this.",
    );
    expect(
      requestNeeds({
        ...STATE,
        target: { kind: "choose", destinationId: null },
        services: [],
        draft: EMPTY_REQUEST_DRAFT,
      }),
    ).toBe(
      "Add a place, your dates, how many guests are coming and one thing AMPM can help with to send this.",
    );
  });

  it("builds the request only when everything is there", () => {
    expect(toAssistanceRequest(STATE, true)).toMatchObject({
      hotelIds: ["h1", "h2"],
      services: ["availability_check"],
      details: { dateFrom: "2099-02-14", guestEstimate: 120, roomsRequired: null },
      asDraft: true,
    });
    expect(toAssistanceRequest({ ...STATE, services: [] }, false)).toBeNull();
    expect(toAssistanceRequest({ ...STATE, draft: EMPTY_REQUEST_DRAFT }, false)).toBeNull();
    expect(
      toAssistanceRequest({ ...STATE, target: { kind: "hotels", hotelIds: [] } }, false),
    ).toBeNull();
  });

  it("does not take a mistake for an answer", () => {
    expect(requestReady({ ...STATE, draft: { ...DRAFT, dateTo: "2027-02-10" } })).toBe(false);
    expect(requestReady({ ...STATE, draft: { ...DRAFT, rooms: "forty" } })).toBe(false);
    expect(requestReady({ ...STATE, target: { kind: "choose", destinationId: null } })).toBe(false);
    expect(requestReady(STATE)).toBe(true);
  });
});

describe("the functions", () => {
  it("become chips, and what no chip covers stays in words", () => {
    expect(functionsFrom("Sangeet, wedding, reception")).toEqual({
      functions: ["sangeet", "wedding"],
      others: "reception",
    });
    expect(functionsFrom("Mehendi, sangeet and wedding")).toEqual({
      functions: ["mehendi", "sangeet", "wedding"],
      others: "",
    });
    expect(functionsFrom("Welcome and farewell lunch").others).toBe("Welcome and farewell lunch");
    expect(functionsFrom(null)).toEqual({ functions: [], others: "" });
  });

  it("go out as one line, in the order they happen", () => {
    const functions = toggleFunction(toggleFunction([], "wedding"), "mehendi");
    const state = { functions, draft: { ...DRAFT, functions: " Reception " } };
    expect(functionsText(state)).toBe("Mehendi, Wedding, Reception");
    expect(toAssistanceRequest({ ...STATE, ...state }, false)?.details.functionsSummary).toBe(
      "Mehendi, Wedding, Reception",
    );
    expect(toggleFunction(functions, "wedding")).toEqual(["mehendi"]);
  });
});

describe("what AMPM already knows", () => {
  // Only its dates are read here.
  const wedding = (from: string | null, to: string | null): WeddingDetailsView => ({
    brideName: null,
    groomName: null,
    preferredLocations: null,
    tentativeDateFrom: from,
    tentativeDateTo: to,
    contactPreference: null,
    confirmedAt: null,
  });

  it("fills in the wedding's dates, and the rest from the last request", () => {
    expect(knownRequest(wedding("2027-12-01", "2027-12-03"), ENQUIRY)).toEqual({
      functions: ["sangeet", "wedding"],
      draft: {
        dateFrom: "2027-12-01",
        dateTo: "2027-12-03",
        guests: "300",
        rooms: "80",
        functions: "reception",
      },
    });
  });

  it("takes one day for a wedding with one, and the last request's dates without any", () => {
    expect(knownRequest(wedding("2027-12-01", null), undefined).draft).toEqual({
      dateFrom: "2027-12-01",
      dateTo: "2027-12-01",
    });
    expect(knownRequest(wedding(null, null), ENQUIRY).draft).toMatchObject({
      dateFrom: "2027-02-12",
      dateTo: "2027-02-14",
    });
    expect(knownRequest(undefined, undefined)).toEqual({ functions: [], draft: {} });
  });

  it("opens a saved draft in the form's own words", () => {
    const state = stateFromDraft({
      ...ENQUIRY,
      requestedServices: ["negotiation", "not_a_service"],
      budgetMin: { minor: 50_000_000, currency: "INR" },
      notesClient: "Two wheelchairs",
    });
    expect(state.services).toEqual(["negotiation"]);
    expect(state.functions).toEqual(["sangeet", "wedding"]);
    expect(state.draft).toMatchObject({
      functions: "reception",
      budgetMin: "500000",
      budgetMax: "",
      notes: "Two wheelchairs",
    });
  });
});

describe("the services", () => {
  it("are switched on and off, and named as the catalogue does", () => {
    expect(toggleService(["availability_check"], "negotiation")).toEqual([
      "availability_check",
      "negotiation",
    ]);
    expect(toggleService(["negotiation"], "negotiation")).toEqual([]);
    const catalogue = [{ key: "negotiation" as const, name: "Negotiate rates", chargeable: true }];
    expect(serviceNames(["negotiation", "site_visit"], catalogue)).toEqual([
      "Negotiate rates",
      "Site visit",
    ]);
  });

  it("say which of them may cost extra", () => {
    expect(serviceNote({ chargeable: true })).toBe("May cost extra");
    expect(serviceNote({ chargeable: false })).toBe("Included in your plan");
  });
});

describe("the budget and the other functions", () => {
  it("stand open only when the request already says something there", () => {
    expect(saysMore(STATE)).toBe(false);
    expect(saysMore({ ...STATE, draft: { ...DRAFT, budgetMax: "800000" } })).toBe(true);
  });
});

describe("the hotels being asked", () => {
  it("are named with what each can hold, or its place when AMPM knows neither", () => {
    const capacity = { min: 80, max: 420 };
    const known = { ...HOTEL, summary: { ...HOTEL.summary, capacity } };
    expect(askedHotelLine(known)).toBe("Holds up to 420");
    expect(askedHotelLine(HOTEL)).toBe("Udaipur");
  });

  it("are asked one, two or more at a time", () => {
    const ask = (...hotelIds: string[]) => afterSending({ kind: "hotels", hotelIds });
    expect(ask("a")[0]).toBe("We ask the hotel about your dates.");
    expect(ask("a", "b")).toEqual([
      "We ask both hotels about your dates.",
      "Each answer shows in Enquiries.",
      "If one suits you, we send a proposal with the full price.",
    ]);
    expect(ask("a", "b", "c")[0]).toBe("We ask every hotel about your dates.");
    expect(afterSending({ kind: "choose", destinationId: null })[0]).toMatch(/in a chat with you/);
  });
});

describe("the words that go with it", () => {
  it("counts the other hotels a request named", () => {
    expect(othersSummary(1)).toBeNull();
    expect(othersSummary(2)).toBe("and 1 other hotel");
    expect(othersSummary(3)).toBe("and 2 other hotels");
  });

  it("writes the first message of a chat about a place", () => {
    const state: AssistanceRequestState = {
      ...STATE,
      functions: ["sangeet"],
      draft: { ...DRAFT, datesFlexible: true },
    };
    const message = helpMeChooseMessage("Jaipur", state, ["Check availability"]);
    expect(message).toContain("Please help me choose a hotel in Jaipur.");
    expect(message).toContain("Dates: 14 to 16 February 2099, can move by a few days");
    expect(message).toContain("Functions: Sangeet");
    expect(message).toContain("Help with: Check availability");
    expect(message).not.toContain("Budget");
  });
});
