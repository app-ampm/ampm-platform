import {
  auditChanged,
  auditDeed,
  auditEventSummary,
  auditViewFilter,
  auditWho,
  formatMoment,
  type AuditPeople,
} from "./audit-log.format";
import { STAFF_USER_ID, auditEventFixture } from "./admin.test-utils";

const PEOPLE: AuditPeople = { me: "me", names: new Map([[STAFF_USER_ID, "Eva Menon"]]) };

describe("auditDeed", () => {
  it("says what was done to what, in a short sentence", () => {
    const deed = (action: "create" | "delete" | "restricted_read" | "export", entityType: string) =>
      auditDeed({ action, entityType });
    expect(deed("create", "enquiry")).toBe("Added an enquiry");
    expect(deed("delete", "hotel_room")).toBe("Removed a hotel room");
    expect(deed("restricted_read", "guest.identity")).toBe("Opened a guest identity");
    expect(deed("export", "payment_ledger")).toBe("Downloaded a list of payments");
  });

  it("puts a record's stored name in plain words", () => {
    expect(auditDeed(auditEventFixture())).toBe("Changed a colleague’s account");
  });

  it("reads a session as signing in and out", () => {
    expect(auditDeed({ action: "create", entityType: "session" })).toBe("Signed in");
    expect(auditDeed({ action: "delete", entityType: "session" })).toBe("Signed out");
  });

  it("tells your own sign-out from signing somebody else out", () => {
    const ended = (revokedReason: string) =>
      auditDeed({ action: "update", entityType: "session", after: { revokedReason } });
    expect(ended("signed_out")).toBe("Signed out");
    expect(ended("password_reset")).toBe("Signed out");
    expect(ended("account_suspended")).toBe("Signed someone out");
    expect(ended("role_changed")).toBe("Signed someone out");
  });
});

describe("auditWho", () => {
  it("names the reader and the team, and says what anyone else is", () => {
    expect(auditWho({ actorType: "user", actorUserId: "me" }, PEOPLE)).toBe("You");
    expect(auditWho({ actorType: "user", actorUserId: STAFF_USER_ID }, PEOPLE)).toBe("Eva Menon");
    expect(auditWho({ actorType: "user", actorUserId: "client" }, PEOPLE)).toBe(
      "Someone with an account",
    );
    expect(auditWho({ actorType: "guest_token", actorUserId: null }, PEOPLE)).toBe("A guest");
    expect(auditWho({ actorType: "system", actorUserId: null }, PEOPLE)).toBe("AMPM, by itself");
  });
});

describe("auditChanged", () => {
  it("names the details that differ, and counts the rest", () => {
    expect(auditChanged({ before: { status: "a" }, after: { status: "b" } })).toBe("Status");
    expect(auditChanged({ before: { owner_id: 1, x: 1 }, after: { owner_id: 2, x: 1 } })).toBe(
      "Owner id",
    );
    expect(
      auditChanged({ before: {}, after: { weddingDate: 1, city: 2, guests: 3, note: 4 } }),
    ).toBe("Wedding date, city and 2 more");
  });

  it("says what ends, not that it ends at", () => {
    expect(auditChanged({ before: {}, after: { expiresAt: 1, sent_at: 2 } })).toBe(
      "Expires and sent",
    );
  });

  it("reads the names where a record kept no values", () => {
    expect(auditChanged({ before: null, after: { changedFields: ["checkIn", "note"] } })).toBe(
      "Check in and note",
    );
  });

  it("has nothing to say without both sides, or when they are the same", () => {
    expect(auditChanged({ before: null, after: { status: "b" } })).toBeNull();
    expect(auditChanged({ before: { a: 1 }, after: { a: 1 } })).toBeNull();
  });
});

describe("audit-log.format", () => {
  it("asks the server for a view's action, or for the sessions", () => {
    expect(auditViewFilter("everything")).toEqual({});
    expect(auditViewFilter("export")).toEqual({ action: "export" });
    expect(auditViewFilter("signing_in")).toEqual({ entityType: "session" });
  });

  it("reads a row aloud: who, what and when", () => {
    expect(auditEventSummary(auditEventFixture(), PEOPLE)).toBe(
      "Eva Menon: changed a colleague’s account, 5 November 2026, 18:00",
    );
  });

  it("formats a moment and leaves a bad date untouched", () => {
    expect(formatMoment(auditEventFixture().occurredAt)).toBe("5 November 2026, 18:00");
    expect(formatMoment("not-a-date")).toBe("not-a-date");
  });
});
