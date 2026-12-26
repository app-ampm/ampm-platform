import type { WeddingProjectStatus } from "@ampm/core";
import type { StaffRole } from "@ampm/policy";

import { moveWords, openMoves } from "./wedding-moves";
import { WEDDING_ID, weddingFixture } from "./weddings.test-utils";

/** Someone on the wedding, unless told that they are not. */
const staff = (role: StaffRole, projectIds: readonly string[] = [WEDDING_ID]) =>
  ({ type: "staff", userId: "u1", roles: [role], projectIds }) as const;
const at = (status: WeddingProjectStatus) => weddingFixture({ status });
const held = weddingFixture({
  status: "on_hold",
  hold: { reason: "Waiting for a payment", clientMessage: null, statusBefore: "approvals" },
});

describe("openMoves (permission-matrix §7)", () => {
  it("starts planning only while setting up, and holds any wedding under way", () => {
    expect(openMoves(staff("PM"), at("setup"))).toEqual(["start-planning", "hold"]);
    expect(openMoves(staff("SA"), at("planning"))).toEqual(["hold"]);
    expect(openMoves(staff("SA"), at("live"))).toEqual(["hold"]);
  });

  it("leaves moving on through the approvals to the wedding's own Project Manager (D-318)", () => {
    expect(openMoves(staff("PM"), at("planning"))).toEqual(["start-approvals", "hold"]);
    expect(openMoves(staff("PM"), at("approvals"))).toEqual(["get-ready", "hold"]);
    expect(openMoves(staff("PM", []), at("approvals"))).toEqual([]);
    expect(openMoves(staff("SA"), at("approvals"))).toEqual(["hold"]);
    expect(openMoves(staff("PM"), at("pre_production"))).toEqual(["hold"]);
  });

  it("goes ready and live, and back one step, while the wedding day is on (D-419)", () => {
    for (const role of ["PM", "SA"] as const) {
      expect(openMoves(staff(role), at("pre_production"), true)).toEqual(["mark-ready", "hold"]);
      expect(openMoves(staff(role), at("ready"), true)).toEqual(["go-live", "take-back", "hold"]);
      expect(openMoves(staff(role), at("live"), true)).toEqual(["take-back", "hold"]);
      expect(openMoves(staff(role), at("ready"))).toEqual(["hold"]);
    }
    expect(openMoves(staff("HL"), at("ready"), true)).toEqual([]);
    expect(openMoves(staff("PM"), at("closed"), true)).toEqual([]);
  });

  it("starts closing one that is live, from its last day on (D-426)", () => {
    const live = weddingFixture({ status: "live", dateTo: "2027-02-14" });
    const on = (day: string) => openMoves(staff("PM"), live, true, day);
    expect(on("2027-02-13")).toEqual(["take-back", "hold"]);
    expect(on("2027-02-14")).toEqual(["start-closing", "take-back", "hold"]);
    expect(openMoves(staff("FA"), live, true, "2027-02-15")).toEqual([]);
    expect(openMoves(staff("PM"), at("closure"), true)).toEqual(["hold"]);
    expect(moveWords("start-closing", live).confirm).toBe("Start closing");
  });

  it("only resumes one that is on hold, and leaves a finished one alone", () => {
    expect(openMoves(staff("PM"), held)).toEqual(["resume"]);
    expect(openMoves(staff("SA"), at("closed"))).toEqual([]);
  });

  it("is for a Project Manager on their own weddings, and the Super Admin on all", () => {
    expect(openMoves(staff("PM", []), at("setup"))).toEqual([]);
    expect(openMoves(staff("SA", []), at("setup"))).toEqual(["start-planning", "hold"]);
    for (const role of ["SM", "HT", "FA", "CD"] as const) {
      expect(openMoves(staff(role), at("setup"))).toEqual([]);
      expect(openMoves(staff(role), held)).toEqual([]);
    }
    expect(openMoves(null, at("setup"))).toEqual([]);
  });
});

describe("moveWords", () => {
  it("says what is still to settle before planning starts, and where a held one goes back to", () => {
    const open = weddingFixture({ status: "setup", datesTentative: true, primaryHotel: null });
    expect(moveWords("start-planning", open).description).toBe(
      "Two things are still to settle, which can be done as you plan. The team is told that planning has started.",
    );
    expect(moveWords("start-planning", at("setup")).description).toBe(
      "The team is told that planning has started.",
    );
    expect(moveWords("start-approvals", at("planning")).confirm).toBe("Start approvals");
    expect(moveWords("get-ready", at("approvals")).done).toBe("The wedding is getting ready");
    expect(moveWords("take-back", at("live")).description).toContain("back to “Ready”");
    expect(moveWords("take-back", at("ready")).description).toContain("“Getting ready”");
    expect(moveWords("resume", held).description).toContain("It goes back to “With the client”");
  });
});
