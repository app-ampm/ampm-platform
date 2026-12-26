import { describe, expect, it } from "vitest";

import { clientWeddingList } from "./client-weddings";

describe("a family's weddings (D-428)", () => {
  it("are read from a server that knows nothing of closing yet", () => {
    const older = {
      ...{ id: "0192f3a0-7d3e-7b1a-9c2f-000000000001", name: "Rhea & Aarav", status: "planning" },
      ...{ holdMessage: null, dateFrom: "2027-02-12", dateTo: "2027-02-14", datesTentative: false },
      ...{ destination: null, primaryHotel: null },
    };
    expect(clientWeddingList.parse({ items: [older] }).items).toEqual([
      { ...older, closedOn: null, readUntil: null },
    ]);
  });
});
