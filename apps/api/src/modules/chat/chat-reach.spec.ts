import { describe, expect, it } from "vitest";

import { staffPrincipal } from "../../policy/testing/staff-principal.js";
import { decodeConversationCursor, encodeConversationCursor } from "./chat-cursor.js";
import { staffCan, staffReach } from "./chat-reach.js";

const WEDDING = "018f0000-0000-7000-8000-00000000beef";

/** Which conversations each role reaches, straight from permission-matrix §5.9 row 259 (D-220). */
describe("staffReach", () => {
  it("gives the Super Admin, Sales and Finance every conversation to read", () => {
    for (const role of ["SA", "SM", "FA"] as const) {
      expect(staffReach(staffPrincipal([role]), "read")).toEqual({});
    }
  });

  it("gives Hotel the hotel conversations, Finance no reply, and Guest Relations only their weddings' guest ones", () => {
    expect(staffReach(staffPrincipal(["HT"]), "create")).toEqual({ OR: [{ topic: "hotel" }] });
    expect(staffReach(staffPrincipal(["FA"]), "create")).toBeNull();
    expect(staffReach(staffPrincipal(["RG"], [], [WEDDING]), "read")).toEqual({
      OR: [{ projectId: WEDDING, topic: "guest" }],
    });
    expect(staffReach(staffPrincipal(["PM"], [], [WEDDING]), "update")).toEqual({
      OR: [{ projectId: WEDDING }],
    });
  });
});

describe("staffReach on no wedding", () => {
  it("gives a role that reads its weddings' chats a filter that matches nothing", () => {
    for (const role of ["PM", "CD", "VC", "RG", "HL"] as const) {
      expect(staffReach(staffPrincipal([role]), "read")).toEqual({ id: { in: [] } });
    }
  });

  it("gives null for an action the role does not hold, and to a role with no chat permission", () => {
    expect(staffReach(staffPrincipal(["VC"]), "create")).toBeNull();
    expect(staffReach(staffPrincipal(["VC"], [], [WEDDING]), "create")).toBeNull();
    const noChat = staffPrincipal([], ["admin.configurations.update:all"], [WEDDING]);
    expect(staffReach(noChat, "read")).toBeNull();
  });
});

describe("staffCan", () => {
  it("decides one conversation on its topic and wedding", () => {
    const hotel = { projectId: null, topic: "hotel" } as const;
    const general = { projectId: null, topic: "general" } as const;
    expect(staffCan(staffPrincipal(["HT"]), "create", hotel)).toBe(true);
    expect(staffCan(staffPrincipal(["HT"]), "read", general)).toBe(false);
    expect(staffCan(staffPrincipal(["SM"]), "update", general)).toBe(true);
    expect(
      staffCan(staffPrincipal(["CD"], [], [WEDDING]), "create", {
        projectId: WEDDING,
        topic: "general",
      }),
    ).toBe(false);
  });
});

describe("the conversation cursor", () => {
  it("round-trips, and refuses one the API never issued", () => {
    const cursor = {
      at: new Date("2027-01-02T03:04:05.000Z"),
      id: "018f0000-0000-7000-8000-000000000001",
    };
    expect(decodeConversationCursor(encodeConversationCursor(cursor))).toEqual(cursor);
    expect(() => decodeConversationCursor("not-a-cursor")).toThrow("Validation failed");
  });
});
