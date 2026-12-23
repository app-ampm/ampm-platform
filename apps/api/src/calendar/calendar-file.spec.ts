import { describe, expect, it } from "vitest";

import { writeCalendar, type CalendarEvent } from "./calendar-file.js";

const madeOn = new Date("2026-12-23T00:00:00.000Z");

const SANGEET: CalendarEvent = {
  id: "f-1@ampm",
  title: "Sangeet, Rhea & Aarav",
  when: {
    from: new Date("2027-02-13T14:00:00.000Z"),
    until: new Date("2027-02-13T19:30:00.000Z"),
  },
  place: "Lakeside Lawn, The Lake Palace",
  notes: ["Festive; no black", "7:30 pm: Guests arrive"],
  isCertain: true,
};

const written = (events: readonly CalendarEvent[]) =>
  writeCalendar({ name: "Rhea & Aarav", madeOn, events }).toString("utf8");
/** The file with its cut lines joined again, one entry a line. */
const linesOf = (file: string) => file.replaceAll("\r\n ", "").trimEnd().split("\r\n");

describe("a calendar file (D-339)", () => {
  it("has an event with its moments in UTC, and its own text escaped", () => {
    expect(linesOf(written([SANGEET]))).toEqual([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//AMPM//Wedding programme//EN",
      "CALSCALE:GREGORIAN",
      "X-WR-CALNAME:Rhea & Aarav",
      "BEGIN:VEVENT",
      "UID:f-1@ampm",
      "DTSTAMP:20261223T000000Z",
      "DTSTART:20270213T140000Z",
      "DTEND:20270213T193000Z",
      "SUMMARY:Sangeet\\, Rhea & Aarav",
      "LOCATION:Lakeside Lawn\\, The Lake Palace",
      "DESCRIPTION:Festive\\; no black\\n7:30 pm: Guests arrive",
      "STATUS:CONFIRMED",
      "END:VEVENT",
      "END:VCALENDAR",
    ]);
  });

  it("says of a day something is due by that it takes no time, and how often to fetch the file again", () => {
    const due = { ...SANGEET, when: { day: "2027-02-13" }, takesNoTime: true };
    const file = { name: "AMPM", madeOn, events: [due, SANGEET], refreshHours: 1 };
    const lines = linesOf(writeCalendar(file).toString("utf8"));
    expect(lines.filter((line) => line === "TRANSP:TRANSPARENT")).toHaveLength(1);
    expect(lines).toContain("REFRESH-INTERVAL;VALUE=DURATION:PT1H");
    expect(lines).toContain("X-PUBLISHED-TTL:PT1H");
  });

  it("is the whole day while nobody has said the time, and has no end nobody knows", () => {
    const day = written([{ ...SANGEET, when: { day: "2027-02-13" }, place: null, notes: [] }]);
    expect(day).toContain("DTSTART;VALUE=DATE:20270213\r\n");
    expect(day).not.toMatch(/DTEND|LOCATION|DESCRIPTION/);
    const open = written([{ ...SANGEET, when: { from: madeOn, until: null }, isCertain: false }]);
    expect(open).not.toContain("DTEND");
    expect(open).toContain("STATUS:TENTATIVE");
  });

  it("cuts a long line at 75 bytes, never inside a character", () => {
    const title = "मेहंदी की रात ".repeat(12).trim();
    const file = written([{ ...SANGEET, title }]);
    for (const line of file.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(linesOf(file)).toContain(`SUMMARY:${title}`);
  });

  it("lets nothing written in it start a line of its own", () => {
    const file = written([{ ...SANGEET, title: "Sangeet\r\nEND:VEVENT\rATTENDEE:x\u0007" }]);
    expect(file.match(/END:VEVENT\r\n/g)).toHaveLength(1);
    expect(linesOf(file)).toContain("SUMMARY:Sangeet\\nEND:VEVENT\\nATTENDEE:x ");
  });
});
