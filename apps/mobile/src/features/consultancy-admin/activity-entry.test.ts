import { HOTEL_ENQUIRY_EVENT_MAX } from "@ampm/core";

import {
  clientBoxHelp,
  EMPTY_ENTRY,
  entryRequest,
  tellsClient,
  type EntryDraft,
} from "./activity-entry";

const draft = (over: Partial<EntryDraft>): EntryDraft => ({ ...EMPTY_ENTRY, ...over });
const RATE = "Net rate 18,000";

describe("entryRequest", () => {
  it("sends the hotel's words and the client's as two texts", () => {
    expect(entryRequest(draft({ teamWords: ` ${RATE} `, clientWords: "Free. " }))).toEqual({
      eventType: "hotel_response",
      summary: RATE,
      clientSummary: "Free.",
      internalOnly: true,
      documentId: null,
    });
  });

  it("never carries the team's words into an update for the client", () => {
    expect(entryRequest(draft({ kind: "client_update", teamWords: RATE }))).toBeNull();
    const update = entryRequest(
      draft({ kind: "client_update", teamWords: RATE, clientWords: "Free." }),
    );
    expect(update).toMatchObject({ summary: "Free.", clientSummary: null, internalOnly: false });
    expect(JSON.stringify(update)).not.toContain("18,000");
  });

  it("leaves the client's words out of a negotiation note, which has no box for them", () => {
    const note = entryRequest(
      draft({ kind: "negotiation_note", teamWords: RATE, clientWords: "Free." }),
    );
    expect(note).toMatchObject({ summary: RATE, clientSummary: null, internalOnly: true });
  });

  it("waits for the required box, and for words the API can keep", () => {
    expect(entryRequest(draft({ clientWords: "Free." }))).toBeNull();
    expect(entryRequest(draft({ teamWords: "x".repeat(HOTEL_ENQUIRY_EVENT_MAX + 1) }))).toBeNull();
  });
});

describe("tellsClient", () => {
  it("is true only when the client has something to read", () => {
    const tells = (over: Partial<EntryDraft>): boolean => {
      const request = entryRequest(draft(over));
      return request !== null && tellsClient(request);
    };
    expect(tells({ teamWords: RATE })).toBe(false);
    expect(tells({ teamWords: RATE, clientWords: "Free." })).toBe(true);
    expect(tells({ kind: "negotiation_note", teamWords: RATE })).toBe(false);
    expect(tells({ kind: "client_update", clientWords: "Free." })).toBe(true);
  });
});

describe("clientBoxHelp", () => {
  it("says the enquiry moves only when it is waiting for the hotel", () => {
    expect(clientBoxHelp("hotel_response", "awaiting_hotel")).toContain("Response received");
    expect(clientBoxHelp("hotel_response", "negotiating")).not.toContain("Response received");
    expect(clientBoxHelp("client_update", "awaiting_hotel")).not.toContain("Response received");
  });
});
