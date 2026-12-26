import type { WeddingArchiving, ClosingList, FinalAccount } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";

const CLOSED = "0192f3a0-7d3e-7b1a-9c2f-0000000000a2";
const NAINA = "local:naina";

/**
 * The closed sister of the team's sample wedding (D-432), as the pages read it: written straight into the tables, so what
 * holds for a wedding that was closed through the API is held to here.
 */
describe("The closed sample wedding (e2e)", () => {
  let day: WeddingDaySuite;
  const reads = async <T>(subject: string, path: string): Promise<T> => {
    const res = await day.on(subject, "get", CLOSED, path);
    expect(res.status, `${path}: ${JSON.stringify(res.body)}`).toBe(200);
    return res.body.data;
  };

  beforeAll(async () => {
    day = await startWeddingDay("E2E-Closed-Sample");
  });
  afterAll(() => day.suite.close());

  it("was closed with everything settled, and nothing of its records open", async () => {
    const list = await reads<ClosingList>("local:pm", "/closing-list");
    expect(list).toMatchObject({ settled: 8, total: 8 });
    expect(list.items.filter(({ open }) => open !== null)).toEqual([]);
  });

  it("comes to what its final account says", async () => {
    const account = await reads<FinalAccount>("local:fa", "/final-account");
    expect(account).toMatchObject({ status: "approved", hasMoved: false, unpaid: [] });
    expect(account.missing).toEqual({ milestones: [], bills: [] });
  });

  it("is read by its own family alone, and not yet to be archived", async () => {
    const theirs = `/projects/weddings/${CLOSED}`;
    expect((await day.suite.call(NAINA, "get", `${theirs}/afterwards`)).body.data).toMatchObject({
      gallery: { url: expect.stringMatching(/^https:/) },
      feedback: { rating: 5 },
    });
    expect((await day.suite.call("local:client", "get", theirs)).status).toBe(404);
    expect(await reads<WeddingArchiving>("local:pm", "/archiving")).toMatchObject({
      isReading: true,
      archived: null,
    });
  });
});
