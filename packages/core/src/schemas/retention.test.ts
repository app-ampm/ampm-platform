import { describe, expect, it } from "vitest";

import { timedUuid } from "../offline/ids";
import { RSVP_NOTICE } from "./rsvp-notice";
import {
  guestsGoOn,
  RETENTION_BATCH,
  retentionApproval,
  retentionKeep,
  retentionPolicy,
} from "./retention";

const ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";

describe("how long AMPM keeps things (D-395)", () => {
  it("starts with what the guests' page promises, and is never longer", () => {
    const policy = retentionPolicy.parse({});
    expect(policy).toEqual({
      ...{ identityDays: 30, guestMonths: 12 },
      ...{ leadMonths: 24, proposeDaysBefore: 7 },
    });
    const said = JSON.stringify(RSVP_NOTICE);
    expect(said).toContain(`${policy.guestMonths} months after the wedding`);
    expect(said).toContain(`${policy.identityDays} days after you leave`);
    expect(retentionPolicy.safeParse({ identityDays: 31 }).success).toBe(false);
    expect(retentionPolicy.safeParse({ guestMonths: 13 }).success).toBe(false);
  });
});

describe("when a wedding's guests go (D-429)", () => {
  const LAST = { dateTo: "2027-02-14" };

  it.each([
    ["so long after it was closed", "2027-03-01", 6, "2027-09-01"],
    ["never later than the guests were told", "2027-03-01", 12, "2028-02-14"],
    ["not later for a wedding closed late either", "2027-12-20", 6, "2028-02-14"],
    ["as they were told while it isn't closed", null, 6, "2028-02-14"],
  ])("%s", (_what, closedOn, months, day) => {
    expect(guestsGoOn({ ...LAST, closedOn }, months)).toBe(day);
  });
});

describe("an answer to what was kept long enough (D-395)", () => {
  it("names each once, and not too many", () => {
    expect(retentionApproval.safeParse({ ids: [ID] }).success).toBe(true);
    expect(retentionApproval.safeParse({ ids: [] }).success).toBe(false);
    expect(retentionApproval.safeParse({ ids: [ID, ID] }).success).toBe(false);
    const many = Array.from({ length: RETENTION_BATCH + 1 }, (_, index) => timedUuid(ID, index));
    expect(retentionApproval.safeParse({ ids: many }).success).toBe(false);
  });

  it("keeps something longer only for a reason, and for one of a few spans", () => {
    const kept = { ids: [ID], days: 90, reason: "The hotel asked us to wait" };
    expect(retentionKeep.safeParse(kept).success).toBe(true);
    expect(retentionKeep.safeParse({ ...kept, reason: "   " }).success).toBe(false);
    expect(retentionKeep.safeParse({ ...kept, days: 91 }).success).toBe(false);
  });
});
