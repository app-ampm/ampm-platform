import { describe, expect, it } from "vitest";

import { GUESTS_PICKED_MAX, guestInvitesRequest } from "./guest-invites";

const id = (last: number) => `0192f3a0-7d3e-7b1a-9c2f-${last.toString(16).padStart(12, "0")}`;
const SANGEET = id(1);
const HALDI = id(2);

/** The parts of a request that are refused. */
function refused(request: unknown): string[] {
  const parsed = guestInvitesRequest.safeParse(request);
  return parsed.success ? [] : parsed.error.issues.map(({ path }) => path.join("."));
}

describe("asking guests to functions, as requests carry it (D-357)", () => {
  it("names the guests, or the filters that leave them, and never both or neither", () => {
    expect(refused({ guestIds: [id(9)], invite: [SANGEET] })).toEqual([]);
    expect(refused({ matching: { side: "bride" }, invite: [SANGEET] })).toEqual([]);
    expect(refused({ invite: [SANGEET] })).toEqual(["guestIds"]);
    expect(refused({ guestIds: [id(9)], matching: {}, invite: [SANGEET] })).toEqual(["guestIds"]);
  });

  it("needs a function, and never asks to one and takes off it at once", () => {
    expect(refused({ guestIds: [id(9)] })).toEqual(["invite"]);
    expect(refused({ guestIds: [id(9)], invite: [HALDI], takeOff: [SANGEET] })).toEqual([]);
    expect(refused({ guestIds: [id(9)], invite: [SANGEET], takeOff: [SANGEET] })).toEqual([
      "takeOff",
    ]);
  });

  it("takes no more than so many by name, and no wedding inside the filters", () => {
    const guestIds = Array.from({ length: GUESTS_PICKED_MAX + 1 }, (_, at) => id(at + 10));
    expect(refused({ guestIds, invite: [SANGEET] })).toEqual(["guestIds"]);
    expect(refused({ matching: { projectId: id(5) }, invite: [SANGEET] })).toEqual(["matching"]);
  });
});
