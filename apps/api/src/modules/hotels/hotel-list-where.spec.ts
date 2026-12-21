import { describe, expect, it } from "vitest";

import { catalogueOrder, catalogueWhere, reachWhere } from "./hotel-list-where.js";

const ACCOUNT = "018f0000-0000-7000-8000-0000000000a1";

describe("the client catalogue's WHERE and ORDER (W5 slice 5b)", () => {
  it("opens nothing to an empty reach, and only demo hotels to a demo reach", () => {
    expect(reachWhere([])).toMatchObject({ id: { in: [] } });
    expect(reachWhere(["demo_hotels"])).toMatchObject({ demoVisible: true });
  });

  it("puts the capacity and the setting on one venue", () => {
    const where = catalogueWhere(
      ["all_hotels"],
      { limit: 20, minGuestCapacity: 500, venueSetting: "outdoor" },
      null,
    );
    expect(where.venues).toEqual({
      some: {
        deletedAt: null,
        isIndoor: false,
        OR: [{ capacityBanquet: { gte: 500 } }, { capacityReception: { gte: 500 } }],
      },
    });
  });

  it("keeps a rating however it is written, and a category that is no rating exactly", () => {
    const any = [
      { starCategory: "5" },
      { starCategory: { startsWith: "5 " } },
      { starCategory: { startsWith: "5-" } },
    ];
    expect(catalogueWhere(["all_hotels"], { limit: 20, star: "5" }, null).OR).toEqual(any);
    expect(catalogueWhere(["all_hotels"], { limit: 20, star: "5 star" }, null).OR).toEqual(any);
    expect(catalogueWhere(["all_hotels"], { limit: 20, star: "Heritage" }, null).OR).toEqual([
      { starCategory: "Heritage" },
    ]);
  });

  it("keeps the account's live shortlist, and nothing without an account", () => {
    const saved = catalogueWhere(["all_hotels"], { limit: 20, savedOnly: true }, ACCOUNT);
    expect(saved.AND).toContainEqual({
      savedBy: { some: { accountId: ACCOUNT, deletedAt: null } },
    });
    const none = catalogueWhere(["all_hotels"], { limit: 20, savedOnly: true }, null);
    expect(none.AND).toContainEqual({ savedBy: { some: { id: { in: [] } } } });
  });

  it("orders never-verified hotels last, and every order ends on the id", () => {
    expect(catalogueOrder("recently_verified")[0]).toEqual({
      lastVerifiedAt: { sort: "desc", nulls: "last" },
    });
    expect(catalogueOrder("name").at(-1)).toEqual({ id: "asc" });
  });
});
