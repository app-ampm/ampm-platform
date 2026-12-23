import type { WeddingChangeFacts } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { withEarlier } from "./folded-change.js";

const [SANGEET, LAWN, HALL, LINE, REQUEST] = [
  "0192f3a0-7d3e-7b1a-9c2f-000000000001",
  "0192f3a0-7d3e-7b1a-9c2f-000000000002",
  "0192f3a0-7d3e-7b1a-9c2f-000000000003",
  "0192f3a0-7d3e-7b1a-9c2f-000000000004",
  "0192f3a0-7d3e-7b1a-9c2f-000000000005",
] as const;
const inr = (minor: number) => ({ minor, currency: "INR" as const });

const days = (before: string, after: string): WeddingChangeFacts => ({
  kind: "function_date",
  function: { id: SANGEET, name: "Sangeet" },
  before,
  after,
});
const place = (before: string | null, after: string | null, name = "Somewhere") => ({
  kind: "function_venue" as const,
  function: { id: SANGEET, name: "Sangeet" },
  before: before === null ? null : { id: before, name },
  after: after === null ? null : { id: after, name: "Now" },
});

describe("withEarlier", () => {
  it("goes from how it stood before the first change to how it stands now", () => {
    const first = days("2028-02-14", "2028-02-15");
    const second = days("2028-02-15", "2028-02-16");
    expect(withEarlier(second, first)).toEqual(days("2028-02-14", "2028-02-16"));
  });

  it("is nothing once it is back where it was, whatever a place is called now", () => {
    expect(withEarlier(days("2028-02-15", "2028-02-14"), days("2028-02-14", "2028-02-15"))).toBe(
      null,
    );
    expect(withEarlier(place(HALL, LAWN), place(LAWN, HALL, "The Old Lawn"))).toBe(null);
    expect(withEarlier(place(LAWN, HALL), place(null, LAWN))).toMatchObject({ before: null });
  });

  it("leaves a change of another kind, and one the family asked for, as they are", () => {
    const asked: WeddingChangeFacts = {
      kind: "client_request",
      request: { id: REQUEST, title: "A dance floor", number: 4 },
      line: { id: LINE, title: "Décor" },
      amount: inr(500_000),
    };
    expect(withEarlier(asked, days("2028-02-14", "2028-02-15"))).toBe(asked);
    const moved = days("2028-02-14", "2028-02-15");
    expect(withEarlier(moved, place(LAWN, HALL))).toBe(moved);
  });
});
