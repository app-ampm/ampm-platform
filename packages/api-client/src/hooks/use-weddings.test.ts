import { describe, expect, it } from "vitest";

import { weddingsPath } from "./use-weddings";

describe("weddingsPath", () => {
  it("is every wedding in reach, a page of 50, with no filters", () => {
    expect(weddingsPath({})).toBe("/projects-admin/weddings?limit=50");
  });

  it("names only the filters given, in a fixed order, and encodes the words", () => {
    expect(
      weddingsPath({ search: "Aarav & Meera", month: "2027-02", status: "planning", limit: 20 }),
    ).toBe(
      "/projects-admin/weddings?status=planning&month=2027-02&search=Aarav+%26+Meera&limit=20",
    );
    expect(weddingsPath({ view: "coming_up", destinationId: undefined, cursor: "c1" })).toBe(
      "/projects-admin/weddings?view=coming_up&cursor=c1&limit=50",
    );
  });
});
