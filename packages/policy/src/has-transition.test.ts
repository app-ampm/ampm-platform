import { describe, expect, it } from "vitest";

import { canTransition, hasTransition } from "./transitions";

describe("hasTransition (D-214)", () => {
  it("answers whether §7 lists the move at all, whoever makes it", () => {
    expect(hasTransition("subscription", "active", "suspended")).toBe(true);
    expect(hasTransition("subscription", "suspended", "active")).toBe(true);
    expect(hasTransition("subscription", "pending_payment", "cancelled")).toBe(true);
    expect(hasTransition("subscription", "cancelled", "suspended")).toBe(false);
    expect(hasTransition("subscription", "expired", "suspended")).toBe(false);
  });

  it("refuses an unknown entity and a move to the status the record already has", () => {
    expect(hasTransition("nothing", "a", "b")).toBe(false);
    expect(hasTransition("subscription", "active", "active")).toBe(false);
  });

  it("never counts the 'new row' note, which nobody moves", () => {
    expect(hasTransition("subscription", "cancelled", "active")).toBe(false);
  });

  it("leaves who may move it to canTransition", () => {
    const fa = { type: "staff", roles: ["FA"] } as const;
    const sm = { type: "staff", roles: ["SM"] } as const;
    expect(canTransition(fa, "subscription", "active", "suspended")).not.toBeNull();
    expect(canTransition(sm, "subscription", "active", "suspended")).toBeNull();
    expect(canTransition(sm, "subscription", "active", "cancelled")).not.toBeNull();
    expect(canTransition(fa, "subscription", "active", "cancelled")).toBeNull();
  });
});
