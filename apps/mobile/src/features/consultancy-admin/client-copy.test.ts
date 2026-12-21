import { hotelProposalClientView } from "@ampm/core";

import { clientCopy } from "./client-copy";
import { proposalFixture } from "./commercial.fixtures";

describe("clientCopy", () => {
  it("is exactly the client's view: nothing of the team's is on it", () => {
    const copy = clientCopy(proposalFixture());
    // The client's schema is strict: a field that is the team's (our cost, the margin) would fail it.
    expect(hotelProposalClientView.safeParse(copy).success).toBe(true);
    expect(copy).not.toHaveProperty("internalTotal");
    expect(copy).not.toHaveProperty("margin");
  });

  it("leaves out the lines kept to the team", () => {
    const copy = clientCopy(proposalFixture());
    expect(copy.lines.map((line) => line.description)).toEqual(["Deluxe rooms, 3 nights"]);
    expect(JSON.stringify(copy)).not.toContain("Hotel commission");
  });
});
