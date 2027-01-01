import { eventParts } from "./info-request-events.format";
import { requestEventFixture } from "./info-requests.test-utils";

type EventOverrides = Parameters<typeof requestEventFixture>[0];

/** What an event says, with the time and who left to the other half. */
const whatOf = (overrides: EventOverrides): string =>
  eventParts(requestEventFixture(overrides)).what;

describe("eventParts", () => {
  it("says what happened, when, and who did it", () => {
    const { what, when } = eventParts(requestEventFixture());
    expect(what).toBe("Form made");
    expect(when).toMatch(/^24 November 2026, \d\d:\d\d, the team$/);
    expect(eventParts(requestEventFixture({ actorKind: "hotel_person" })).when).toMatch(
      /, the hotel$/,
    );
    expect(eventParts(requestEventFixture({ actorKind: "system" })).when).toMatch(
      /, automatically$/,
    );
  });

  it("reads the team's events: the fields changed, the new end, the channel, the cause", () => {
    expect(
      whatOf({ eventType: "updated", detail: { fields: ["displayLabel", "recipientEmail"] } }),
    ).toBe("Changed the label and email it goes to");
    expect(
      whatOf({
        eventType: "expiry_extended",
        detail: { from: "x", to: "2027-01-23T10:00:00.000Z" },
      }),
    ).toBe("More time, until 23 January 2027");
    expect(whatOf({ eventType: "share_recorded", detail: { channel: "whatsapp" } })).toBe(
      "Shared on WhatsApp",
    );
    expect(whatOf({ eventType: "share_recorded", detail: { channel: "copy" } })).toBe(
      "Link copied",
    );
    expect(whatOf({ eventType: "link_reissued", detail: { generation: 2 } })).toBe("New link made");
    expect(whatOf({ eventType: "revoked", detail: { fromStatus: "open" } })).toBe("Stopped");
    expect(
      whatOf({ eventType: "revoked", detail: { fromStatus: "open", cause: "hotel_deleted" } }),
    ).toBe("Stopped, because the hotel was removed");
  });

  it("reads a hotel person's events (D-189 §6) without naming anyone", () => {
    expect(whatOf({ eventType: "code_requested", detail: { delivery: "screen" } })).toBe(
      "Asked for a code, shown on screen",
    );
    expect(whatOf({ eventType: "code_requested", detail: { delivery: "sms" } })).toBe(
      "Asked for a code, by SMS",
    );
    expect(whatOf({ eventType: "person_verified", detail: { returning: false } })).toBe(
      "A new person joined",
    );
    expect(whatOf({ eventType: "person_verified", detail: { returning: true } })).toBe(
      "A person signed in again",
    );
    expect(
      whatOf({ eventType: "person_updated", detail: { fields: ["fullName", "designation"] } }),
    ).toBe("A person changed their name and job title");
  });

  it("reads the form's own events (D-190 §1): sent back, a correction, a removal", () => {
    expect(whatOf({ eventType: "submitted", detail: { revision: 2 } })).toBe(
      "Sent back, version 2",
    );
    expect(whatOf({ eventType: "submitted", detail: null })).toBe("Sent back");
    expect(whatOf({ eventType: "correction_requested", detail: { correctionId: "c1" } })).toBe(
      "Asked for a correction",
    );
    expect(whatOf({ eventType: "removal_requested", detail: null })).toBe(
      "Asked for their details to be removed",
    );
  });

  it("says what a person took back, and the photos clients no longer see", () => {
    const withdrawn = (detail: NonNullable<EventOverrides>["detail"]) =>
      whatOf({ eventType: "consent_withdrawn", detail });
    expect(withdrawn({ kind: "display_authorisation" })).toBe(
      "Took back the yes to showing their photos (question 7.5)",
    );
    expect(withdrawn({ kind: "all" })).toBe("Took back everything they agreed to");
    expect(withdrawn({ kind: "display_authorisation", photosFlagged: 2 })).toBe(
      "Took back the yes to showing their photos (question 7.5). 2 photos taken away from clients, to set to Only the team",
    );
    expect(withdrawn({ kind: "all", photosFlagged: 1 })).toMatch(
      /^Took back everything they agreed to\. 1 photo taken away from clients/,
    );
  });
});
