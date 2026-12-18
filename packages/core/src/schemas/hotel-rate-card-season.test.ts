import { describe, expect, it } from "vitest";

import { hotelClientPreview } from "./hotel-client-preview";
import { rateCardDuplicateRequest } from "./hotel-rates";

describe("rate card duplicate request (D-236)", () => {
  it("takes a name and an optional season that runs forwards", () => {
    expect(rateCardDuplicateRequest.parse({ name: " Season 2027-28 " })).toEqual({
      name: "Season 2027-28",
    });
    const season = { name: "Next", validFrom: "2027-10-01", validTo: "2028-03-31" };
    expect(rateCardDuplicateRequest.parse(season)).toEqual(season);
  });

  it("refuses a blank name, a season ending before it starts, and any other field", () => {
    expect(rateCardDuplicateRequest.safeParse({ name: " " }).success).toBe(false);
    const inverted = rateCardDuplicateRequest.safeParse({
      name: "Next",
      validFrom: "2028-04-01",
      validTo: "2028-03-31",
    });
    expect(inverted.success).toBe(false);
    expect(inverted.error?.issues[0]?.path).toEqual(["validTo"]);
    expect(rateCardDuplicateRequest.safeParse({ name: "Next", status: "verified" }).success).toBe(
      false,
    );
  });
});

describe("hotel client preview", () => {
  it("refuses anything beside the client view, the status and whether clients see it", () => {
    const extra = hotelClientPreview.safeParse({
      hotel: {},
      status: "draft",
      visibleToClients: false,
      internalNotes: "x",
    });
    expect(extra.success).toBe(false);
    expect(extra.error?.issues.some((issue) => issue.code === "unrecognized_keys")).toBe(true);
  });
});
