import { describe, expect, it } from "vitest";

import { leadStatus } from "./schemas/leads.js";
import { isUnpickedLead } from "./unpicked-lead.js";

describe("a lead nobody has picked up", () => {
  it("is new, or in the demo it opened by itself, and has no owner", () => {
    const unpicked = leadStatus.options.filter((status) =>
      isUnpickedLead({ status, ownerUserId: null }),
    );
    expect(unpicked).toEqual(["new", "demo_offered", "demo_accessed"]);
  });

  it("is nobody's once somebody has taken it", () => {
    for (const status of leadStatus.options) {
      expect(isUnpickedLead({ status, ownerUserId: "018f0000-0000-7000-8000-00000000cafe" })).toBe(
        false,
      );
    }
  });
});
