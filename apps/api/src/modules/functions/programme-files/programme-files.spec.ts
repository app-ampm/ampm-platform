import type { ClientFunctionDetail } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { programmeCalendar } from "./programme-calendar.js";
import { renderProgramme } from "./programme-sheet.js";
import { aboutOf, lineTime, whenOf, whereOf } from "./programme-words.js";

const NOW = new Date("2026-12-23T06:00:00.000Z");

const SANGEET: ClientFunctionDetail = {
  id: "0192f3a0-7d3e-7b1a-9c2f-00000000f001",
  type: { key: "sangeet", name: "Sangeet" },
  name: "Sangeet",
  functionDate: "2027-02-13",
  startTime: "19:30",
  endTime: "01:00",
  venue: { name: "Lakeside Lawn", hotelName: "The Lake Palace", address: null },
  guestEstimate: 220,
  theme: "A night at the palace",
  dressCode: null,
  status: "confirmed",
  cancelledAt: null,
  sharedLines: 1,
  programme: [
    { id: "l-1", startTime: "19:30", endTime: "20:00", title: "Guests arrive", description: null },
    { id: "l-2", startTime: "00:30", endTime: null, title: "Last song", description: "Together" },
  ],
};
const fn = (over: Partial<ClientFunctionDetail> = {}) => ({ ...SANGEET, ...over });
const calendarOf = (...functions: readonly ClientFunctionDetail[]) =>
  programmeCalendar({ wedding: "Rhea & Aarav", functions }, NOW)
    .toString("utf8")
    .replaceAll("\r\n ", "");

describe("a function in words, for a file (D-339)", () => {
  it("says when and where in full, for somebody who has only the paper", () => {
    expect(whenOf(fn())).toBe("Saturday 13 February 2027, 7:30 pm to 1 am");
    expect(whenOf(fn({ startTime: null }))).toBe("Saturday 13 February 2027, time to come");
    expect(whereOf(fn())).toBe("Lakeside Lawn, The Lake Palace");
    expect(whereOf(fn({ venue: null }))).toBeNull();
    expect(aboutOf(fn({ dressCode: "No black" }))).toEqual([
      "Theme: A night at the palace",
      "What to wear: No black",
    ]);
    expect(SANGEET.programme.map(lineTime)).toEqual(["7:30 pm to 8 pm", "12:30 am"]);
  });
});

describe("the calendar of a programme (D-339)", () => {
  it("has each function in India's time, over midnight when it runs that long", () => {
    const text = calendarOf(fn());
    expect(text).toContain("DTSTART:20270213T140000Z\r\nDTEND:20270213T193000Z");
    expect(text).toContain("SUMMARY:Sangeet\\, Rhea & Aarav");
    expect(text).toContain("7:30 pm to 8 pm: Guests arrive\\n12:30 am: Last song");
    expect(text).toContain("STATUS:CONFIRMED");
  });

  it("takes the whole day while there is no time, and says what isn't settled", () => {
    const text = calendarOf(fn({ startTime: null, endTime: null, status: "planned" }), fn());
    expect(text).toContain("DTSTART;VALUE=DATE:20270213");
    expect(text).toContain("STATUS:TENTATIVE");
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });
});

describe("the programme as a PDF (D-339)", () => {
  it("is the same file for the same programme on the same day, and another once it changes", async () => {
    const print = (...functions: readonly ClientFunctionDetail[]) =>
      renderProgramme({ wedding: "Rhea & Aarav", functions }, NOW);
    const [one, again, changed, whole] = await Promise.all([
      print(fn()),
      print(fn()),
      print(fn({ venue: null })),
      print(fn(), fn({ name: "Pheras", programme: [] })),
    ]);
    expect(one.subarray(0, 5).toString()).toBe("%PDF-");
    expect(one.equals(again)).toBe(true);
    expect(one.equals(changed)).toBe(false);
    expect(one.equals(whole)).toBe(false);
  });
});
