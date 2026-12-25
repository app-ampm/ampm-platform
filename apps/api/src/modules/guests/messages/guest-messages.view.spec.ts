import { describe, expect, it } from "vitest";

import type { BatchTally } from "./guest-batches.repository.js";
import { batchState, toCounts } from "./guest-messages.view.js";

const NOW = new Date("2027-01-10T06:00:00.000Z");
const due = { sendAt: NOW, cancelledAt: null };
const tally = (status: BatchTally["status"], homes: number, opened = 0): BatchTally => ({
  batchId: "one",
  status,
  homes,
  opened,
});
const stateOf = (tallies: BatchTally[], batch: Partial<Parameters<typeof batchState>[0]> = {}) =>
  batchState({ ...due, ...batch }, toCounts(tallies, true), NOW);

describe("toCounts", () => {
  it("adds up every message once, and says who opened theirs only when there is a link", () => {
    const tallies = [tally("sent", 4, 2), tally("delivered", 3, 1), tally("by_hand", 2)];
    expect(toCounts(tallies, true)).toMatchObject({
      homes: 9,
      sent: 4,
      delivered: 3,
      byHand: 2,
      failed: 0,
      opened: 3,
    });
    expect(toCounts(tallies, false).opened).toBeNull();
  });
});

describe("batchState", () => {
  it("is scheduled until its time, and on its way until every message has left", () => {
    const later = { sendAt: new Date(NOW.getTime() + 1) };
    expect(stateOf([tally("waiting", 2)], later)).toBe("scheduled");
    expect(stateOf([tally("waiting", 2)])).toBe("sending");
    expect(stateOf([tally("sending", 1), tally("by_hand", 1)])).toBe("sending");
  });

  it("is the team's once only what they send by hand is left, and done after that", () => {
    expect(stateOf([tally("sent", 4), tally("by_hand", 1)])).toBe("by_hand");
    expect(stateOf([tally("sent", 4), tally("failed", 1)])).toBe("done");
  });

  it("is called off whatever has gone already", () => {
    const cancelledAt = NOW;
    expect(stateOf([tally("sent", 4), tally("cancelled", 1)], { cancelledAt })).toBe("cancelled");
  });
});
