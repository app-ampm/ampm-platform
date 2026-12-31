import { TASK_TITLE_MAX, type WeddingChangeFacts } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { reviewWords } from "./review-words.js";

const id = "0192f3a0-7d3e-7b1a-9c2f-000000000001";
const inr = (minor: number) => ({ minor, currency: "INR" as const });
const sangeet = { id, name: "Sangeet" };

describe("reviewWords", () => {
  it("says the old and the new days and places", () => {
    const dates = reviewWords({
      kind: "wedding_dates",
      before: { dateFrom: "2028-02-14", dateTo: "2028-02-16" },
      after: { dateFrom: "2028-02-20", dateTo: "2028-02-22" },
    });
    expect(dates.title).toBe("Look again: the wedding has new dates");
    expect(dates.description).toContain(
      "It was 14 to 16 February 2028. It is now 20 to 22 February 2028.",
    );
    const moved = { kind: "function_date", function: sangeet } as const;
    const day = reviewWords({ ...moved, before: "2028-02-14", after: "2028-02-15" });
    expect(day.title).toBe("Look again: Sangeet has a new day");
    expect(day.description).toContain("It was on 14 February 2028. It is now on 15 February 2028.");
    const lawn = { id, name: "Lake Lawn" };
    const place = { kind: "function_venue", function: sangeet, before: lawn } as const;
    expect(reviewWords({ ...place, after: null }).description).toContain(
      "It was at Lake Lawn. Another is still to be chosen.",
    );
  });

  it("keeps every amount out of a task, which everybody on the wedding may read", () => {
    const line = { id, title: "Food" };
    const changes: WeddingChangeFacts[] = [
      { kind: "budget_line", line, before: inr(123_456), after: inr(234_567) },
      { kind: "budget_total", before: inr(123_456), after: inr(234_567) },
      {
        kind: "client_request",
        request: { id, title: "Twenty more guests", number: 12 },
        line,
        amount: inr(123_456),
      },
    ];
    for (const facts of changes) {
      const { title, description } = reviewWords(facts);
      expect(`${title} ${description}`).not.toMatch(/1.?234|2.?345|₹/);
    }
  });

  it("clips a title to what a task takes", () => {
    const named = { id, name: "S".repeat(TASK_TITLE_MAX) };
    const moved = { kind: "function_date", function: named } as const;
    const { title } = reviewWords({ ...moved, before: "2028-02-14", after: "2028-02-15" });
    expect(title).toHaveLength(TASK_TITLE_MAX);
    expect(title.endsWith("…")).toBe(true);
  });
});
