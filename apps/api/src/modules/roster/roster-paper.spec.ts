import type { Shift } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { renderRoster, type RosterPaper } from "./roster-paper.js";

const SANGEET = {
  id: "0192f1a0-0000-7000-8000-000000000001",
  name: "Sangeet",
  typeKey: "sangeet",
  functionDate: "2027-02-13",
  startTime: "19:30",
  venue: "Lakeside Lawn",
  wentLiveAt: null,
  endedAt: null,
};
const SHIFT: Shift = {
  id: "0192f1a0-0000-7000-8000-000000000002",
  person: { id: "0192f1a0-0000-7000-8000-000000000003", name: "Zoya Khan" },
  functionId: SANGEET.id,
  role: "function_lead",
  startsAt: "2027-02-13T10:30:00.000Z",
  endsAt: "2027-02-13T19:30:00.000Z",
  notes: "Keys at the porch",
  status: "confirmed",
  isToTell: false,
  onDutyAt: null,
  offDutyAt: null,
  version: 1,
};
/** The setting up, the evening before; and somebody at the desk, at no function. */
const EARLY = {
  ...SHIFT,
  startsAt: "2027-02-12T10:30:00.000Z",
  endsAt: "2027-02-12T14:30:00.000Z",
};
const DESK: Shift = { ...SHIFT, functionId: null, role: "hospitality_desk", notes: null };
const PAPER: RosterPaper = {
  wedding: "Rhea & Aarav",
  functions: [SANGEET],
  shifts: [EARLY, SHIFT, DESK],
};
const TODAY = new Date("2027-02-05T04:42:00.000Z");

describe("a roster on paper", () => {
  it("is a PDF, and the same one again on the same day", async () => {
    const first = await renderRoster(PAPER, TODAY);
    expect(first.subarray(0, 5).toString()).toBe("%PDF-");
    const later = new Date(TODAY.getTime() + 60 * 60 * 1000);
    expect((await renderRoster(PAPER, later)).equals(first)).toBe(true);
    const fewer = { ...PAPER, shifts: [SHIFT] };
    expect((await renderRoster(fewer, TODAY)).equals(first)).toBe(false);
  });

  it("carries a roster of any length", async () => {
    const shifts = Array.from({ length: 120 }, () => SHIFT);
    expect((await renderRoster({ ...PAPER, shifts }, TODAY)).length).toBeGreaterThan(1000);
  });
});
