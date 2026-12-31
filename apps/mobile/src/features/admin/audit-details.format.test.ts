import type { AuditEventView } from "@ampm/core";

import { STAFF_USER_ID, auditEventFixture } from "./admin.test-utils";
import { auditFacts } from "./audit-details.format";
import type { AuditPeople } from "./audit-log.format";

const PEOPLE: AuditPeople = { me: "me", names: new Map([[STAFF_USER_ID, "Eva Menon"]]) };
const HOTEL_ID = "018f0000-0000-7000-8000-0000000009c1";

/** The facts of one event, by their labels. */
const factsOf = (event: Partial<AuditEventView>) =>
  Object.fromEntries(
    auditFacts(auditEventFixture(event), PEOPLE).map(({ label, value }) => [label, value]),
  );

describe("auditFacts", () => {
  it("says who, when, and only the details that changed, before and after", () => {
    const before = { status: "invited", name: "Eva" };
    expect(factsOf({ before, after: { status: "active", name: "Eva" } })).toEqual({
      Who: "Eva Menon",
      When: "5 November 2026, 18:00",
      Before: "Status: invited",
      After: "Status: active",
    });
  });

  it("puts a kept value in words: a colleague, a day, a moment, a yes, nothing", () => {
    const before = { ownerId: null, weddingDate: "2027-02-10", isOpen: false };
    const after = { ownerId: STAFF_USER_ID, weddingDate: null, isOpen: true };
    expect(factsOf({ before, after })).toMatchObject({
      Before: "Owner: nothing\nWedding date: 10 February 2027\nIs open: no",
      After: "Owner: Eva Menon\nWedding date: nothing\nIs open: yes",
    });
  });

  it("reads an amount as money, and counts a list of a machine's numbers", () => {
    const before = { approvedAmount: "450000.00", guestIds: [HOTEL_ID] };
    const after = { approvedAmount: "512500.50", guestIds: [] };
    expect(factsOf({ before, after })).toMatchObject({
      Before: "Approved amount: ₹4,50,000\nGuest ids: 1 in all",
      After: "Approved amount: ₹5,12,500.50\nGuest ids: nothing",
    });
  });

  it("keeps what is masked masked", () => {
    const facts = factsOf({ before: { phone: "[redacted]" }, after: { phone: null } });
    expect(facts.Before).toBe("Phone: hidden");
  });

  it("counts a machine's numbers and what is past the first six, never reads them out", () => {
    expect(factsOf({ before: null, after: { hotelId: HOTEL_ID } }).Details).toBe("1 in the record");
    const after = { hotelId: HOTEL_ID, a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7 };
    expect(factsOf({ before: null, after }).Details).toMatch(
      /^A: 1\n.*F: 6\n2 more in the record$/s,
    );
  });

  it("leaves out what a record holds nothing for, unless it became nothing", () => {
    const after = { count: 3, accountId: null, note: "" };
    expect(factsOf({ before: null, after }).Details).toBe("Count: 3");
    expect(factsOf({ before: { note: "Late" }, after: { note: null } }).After).toBe(
      "Note: nothing",
    );
  });

  it("names what changed where only the names were written down", () => {
    expect(factsOf({ before: null, after: { changedFields: ["checkIn", "note"] } })).toMatchObject({
      Changed: "Check in and note",
    });
  });

  it("says why, where a reason was given, and leaves out what the record does not hold", () => {
    expect(factsOf({ before: null, after: { reason: "Asked twice" } })).toEqual({
      Who: "Eva Menon",
      When: "5 November 2026, 18:00",
      Why: "Asked twice",
    });
    expect(Object.keys(factsOf({ before: null, after: null }))).toEqual(["Who", "When"]);
  });
});
