import { describe, expect, it } from "vitest";

import { renderRunOfShow, type PaperOf } from "./run-of-show-paper.js";

const PAPER: PaperOf = {
  wedding: "Rhea & Aarav",
  function: {
    id: "0192f1a0-0000-7000-8000-000000000001",
    name: "Sangeet",
    typeKey: "sangeet",
    functionDate: "2027-02-13",
    startTime: "19:30",
    venue: "Lakeside Lawn",
    wentLiveAt: null,
    endedAt: null,
  },
  standing: "Version 3",
  cues: [
    {
      id: "0192f1a0-0000-7000-8000-000000000002",
      title: "The couple arrive by boat",
      startsAt: "2027-02-13T14:10:00.000Z",
      endsAt: "2027-02-13T14:20:00.000Z",
      notes: "From the jetty, on the DJ’s signal",
      caller: { userId: null, name: "Zoya" },
      vendor: null,
    },
  ],
};
const TODAY = new Date("2027-02-12T04:42:00.000Z");

describe("a run of show on paper", () => {
  it("is a PDF, and the same one again on the same day", async () => {
    const first = await renderRunOfShow(PAPER, TODAY);
    expect(first.subarray(0, 5).toString()).toBe("%PDF-");
    const later = new Date(TODAY.getTime() + 60 * 60 * 1000);
    expect((await renderRunOfShow(PAPER, later)).equals(first)).toBe(true);
    const other = { ...PAPER, standing: "Version 4" };
    expect((await renderRunOfShow(other, TODAY)).equals(first)).toBe(false);
  });

  it("carries a sheet of any length", async () => {
    const [cue] = PAPER.cues;
    if (!cue) throw new Error("no cue");
    const cues = Array.from({ length: 80 }, (_, index) => ({ ...cue, title: `Moment ${index}` }));
    expect((await renderRunOfShow({ ...PAPER, cues }, TODAY)).length).toBeGreaterThan(1000);
  });
});
