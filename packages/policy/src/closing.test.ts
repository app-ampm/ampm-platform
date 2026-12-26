import { closingKey, type ClosingKey } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { CLOSING_SUBJECTS, mayOnClosing } from "./closing";
import type { PolicyPrincipal } from "./engine";
import type { StaffRole } from "./roles";

const on = (role: StaffRole, memberOf = ["p-1"]): PolicyPrincipal => ({
  type: "staff",
  roles: [role],
  userId: "u-1",
  projectIds: memberOf,
});

const theirs = (principal: PolicyPrincipal, action: "read" | "update" = "update"): ClosingKey[] =>
  closingKey.options.filter((key) => mayOnClosing(principal, action, key, "p-1"));

describe("mayOnClosing: §5.15, the closing list (D-427)", () => {
  it("gives whoever runs the wedding and the Super Admin all eight", () => {
    expect(theirs(on("SA"))).toEqual(closingKey.options);
    expect(theirs(on("PM"))).toEqual(closingKey.options);
    expect(theirs(on("PM", []))).toEqual([]);
  });

  it("gives every other role what it settles, to read and to tick alike", () => {
    const money = ["vendors_paid", "last_invoice", "final_account"];
    expect(theirs(on("HL"))).toEqual(["departures", "lost_and_found"]);
    expect(theirs(on("VC"))).toEqual(["vendors_finished"]);
    expect(theirs(on("FA"))).toEqual(money);
    for (const role of ["HL", "VC", "FA"] as const) {
      expect(theirs(on(role), "read")).toEqual(theirs(on(role)));
    }
  });

  it("gives the others nothing, and names each subject once", () => {
    for (const role of ["SM", "HT", "CD", "RG"] as const) {
      expect(theirs(on(role), "read")).toEqual([]);
    }
    expect(CLOSING_SUBJECTS).toEqual([
      "departures",
      "lost_and_found",
      "vendor_completion",
      "final_accounts",
    ]);
  });
});
