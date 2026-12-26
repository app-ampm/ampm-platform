import { describe, expect, it } from "vitest";

import type { PolicyPrincipal } from "./engine";
import { canMoveFunction } from "./function-day";

const projectId = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";
const staff = (...roles: NonNullable<PolicyPrincipal["roles"]>): PolicyPrincipal => ({
  type: "staff",
  userId: "u1",
  roles,
  projectIds: [projectId],
});
const goLive = { projectId, from: "ready", to: "live" } as const;

describe("who moves a function on the day (§7, D-419)", () => {
  it("lets Hospitality set one live on its day alone, and whoever runs the wedding at any time", () => {
    expect(canMoveFunction(staff("HL"), { ...goLive, isItsDay: true })).toBe(true);
    expect(canMoveFunction(staff("HL"), { ...goLive, isItsDay: false })).toBe(false);
    expect(canMoveFunction(staff("PM"), { ...goLive, isItsDay: false })).toBe(true);
    expect(canMoveFunction(staff("SA"), { ...goLive, isItsDay: false })).toBe(true);
    // Somebody who is both is not held back by the one.
    expect(canMoveFunction(staff("HL", "PM"), { ...goLive, isItsDay: false })).toBe(true);
  });

  it("lets Hospitality take that back, and leaves ending one to whoever runs the wedding", () => {
    const back = { projectId, from: "live", to: "ready", isItsDay: false } as const;
    const over = { projectId, from: "live", to: "completed", isItsDay: true } as const;
    const again = { projectId, from: "completed", to: "live", isItsDay: true } as const;
    expect(canMoveFunction(staff("HL"), back)).toBe(true);
    for (const move of [over, again]) {
      expect(canMoveFunction(staff("HL"), move)).toBe(false);
      expect(canMoveFunction(staff("PM"), move)).toBe(true);
    }
  });

  it("is nobody else's, nor for a wedding they are not on", () => {
    expect(
      canMoveFunction(staff("VC", "CD", "RG", "SM", "HT", "FA"), { ...goLive, isItsDay: true }),
    ).toBe(false);
    const elsewhere = { ...staff("PM"), projectIds: [] };
    expect(canMoveFunction(elsewhere, { ...goLive, isItsDay: true })).toBe(false);
  });
});
