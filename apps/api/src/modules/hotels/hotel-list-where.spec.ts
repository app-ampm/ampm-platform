import { describe, expect, it } from "vitest";

import {
  catalogueOrder,
  catalogueWhere,
  reachWhere,
  type ClientReach,
} from "./hotel-list-where.js";

const ACCOUNT = "018f0000-0000-7000-8000-0000000000a1";
const PERSON = "018f0000-0000-7000-8000-0000000000b1";

const reach = (hotelReach: ClientReach["hotelReach"]): ClientReach => ({
  hotelReach,
  userId: PERSON,
});

describe("the client catalogue's WHERE and ORDER (W5 slice 5b)", () => {
  it("opens nothing to an empty reach, and only demo hotels to a demo reach", () => {
    expect(reachWhere(reach([]))).toMatchObject({ id: { in: [] } });
    expect(reachWhere(reach(["demo_hotels"]))).toMatchObject({ demoVisible: true });
  });

  it("opens a wedding's own hotels to its family, and the catalogue to one with a plan as well", () => {
    const weddings = reachWhere(reach(["project_hotels"])).weddings;
    expect(weddings).toMatchObject({
      some: { deletedAt: null, project: { members: { some: { userId: PERSON } } } },
    });
    expect(reachWhere(reach(["all_hotels", "project_hotels"]))).toEqual({
      status: "active",
      deletedAt: null,
    });
  });

  it("puts the capacity and the setting on one venue", () => {
    const where = catalogueWhere(
      reach(["all_hotels"]),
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
    expect(catalogueWhere(reach(["all_hotels"]), { limit: 20, star: "5" }, null).OR).toEqual(any);
    expect(catalogueWhere(reach(["all_hotels"]), { limit: 20, star: "5 star" }, null).OR).toEqual(
      any,
    );
    expect(catalogueWhere(reach(["all_hotels"]), { limit: 20, star: "Heritage" }, null).OR).toEqual(
      [{ starCategory: "Heritage" }],
    );
  });

  it("keeps the account's live shortlist, and nothing without an account", () => {
    const saved = catalogueWhere(reach(["all_hotels"]), { limit: 20, savedOnly: true }, ACCOUNT);
    expect(saved.AND).toContainEqual({
      savedBy: { some: { accountId: ACCOUNT, deletedAt: null } },
    });
    const none = catalogueWhere(reach(["all_hotels"]), { limit: 20, savedOnly: true }, null);
    expect(none.AND).toContainEqual({ savedBy: { some: { id: { in: [] } } } });
  });

  it("orders never-verified hotels last, and every order ends on the id", () => {
    expect(catalogueOrder("recently_verified").orderBy[0]).toEqual({
      lastVerifiedAt: { sort: "desc", nulls: "last" },
    });
    expect(catalogueOrder("name").orderBy.at(-1)).toEqual({ id: "asc" });
  });
});
