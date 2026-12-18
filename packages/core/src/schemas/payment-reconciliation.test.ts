import { describe, expect, it } from "vitest";

import {
  reconciliationItemsQuery,
  reconciliationPolicy,
  reconciliationResolveRequest,
} from "./payment-reconciliation.js";

describe("payment reconciliation contracts (D-239)", () => {
  it("defaults the policy and keeps it in range", () => {
    expect(reconciliationPolicy.parse({})).toEqual({ notSettledAfterDays: 4, lookbackDays: 7 });
    expect(reconciliationPolicy.safeParse({ lookbackDays: 90 }).success).toBe(false);
  });

  it("lists open items unless asked otherwise", () => {
    expect(reconciliationItemsQuery.parse({}).status).toBe("open");
    expect(reconciliationItemsQuery.safeParse({ kind: "lost" }).success).toBe(false);
  });

  it("asks for a reason when resolving", () => {
    expect(reconciliationResolveRequest.safeParse({ note: " ok " }).success).toBe(false);
    expect(
      reconciliationResolveRequest.parse({ note: " Paid twice, refunded by bank " }).note,
    ).toBe("Paid twice, refunded by bank");
  });
});
