import type { CalendarEntry } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { calendarFeed } from "./calendar-feed.js";

const wedding = { id: "w1", name: "Rhea & Aarav" };
const at = { day: "2027-04-21", time: null, isMine: true, wedding } as const;
const visit = { enquiryId: "e1", client: "Kapoor family", isConfirmed: false } as const;

/** The file with its cut lines joined again, one entry a line. */
const linesOf = (entries: readonly CalendarEntry[]) =>
  calendarFeed(entries, new Date("2026-12-24T00:00:00.000Z"))
    .toString("utf8")
    .replaceAll("\r\n ", "")
    .split("\r\n");
const titles = (entries: readonly CalendarEntry[]) =>
  linesOf(entries).flatMap((line) => (line.startsWith("SUMMARY:") ? [line.slice(8)] : []));

describe("a person's calendar on their phone (D-341)", () => {
  it("says what each thing is and whose wedding it belongs to", () => {
    const entries: CalendarEntry[] = [
      { ...at, kind: "wedding", id: "w1", title: "Rhea & Aarav" },
      {
        ...at,
        ...{ kind: "function", id: "f1", title: "Sangeet", typeKey: "sangeet" },
        ...{ time: "19:30", until: "01:00", isConfirmed: true },
      } as CalendarEntry,
      {
        ...at,
        ...{ kind: "shift", id: "s1", title: "Sangeet", role: "function_lead" },
        ...{ time: "16:00", until: "01:00" },
      } as CalendarEntry,
      { ...at, ...visit, kind: "visit", id: "v1", title: "The Lake Palace", time: "11:00" },
      { ...at, kind: "payment", id: "p1", title: "The second part" },
      { ...at, kind: "answer", id: "a1", title: "The mandap" },
      { ...at, kind: "task", id: "t1", title: "Book the tasting", owner: "Meera" },
      { ...at, kind: "task", id: "t2", title: "File the bills", owner: "Meera", wedding: null },
    ];
    expect(titles(entries)).toEqual([
      "Wedding day\\, Rhea & Aarav",
      "Sangeet\\, Rhea & Aarav",
      "Your shift: Sangeet\\, Rhea & Aarav",
      "Visit\\, The Lake Palace",
      "Payment due: The second part\\, Rhea & Aarav",
      "Answer due: The mandap\\, Rhea & Aarav",
      "Due: Book the tasting\\, Rhea & Aarav",
      "Due: File the bills",
    ]);
  });

  it("runs past midnight, and takes a person's time only for what happens", () => {
    const sangeet = {
      ...{ ...at, kind: "function", id: "f1", title: "Sangeet", typeKey: "sangeet" },
      ...{ time: "19:30", until: "01:00", isConfirmed: false },
    } as CalendarEntry;
    const happens = linesOf([sangeet]);
    expect(happens).toContain("UID:function-f1@ampm");
    expect(happens).toContain("DTSTART:20270421T140000Z");
    expect(happens).toContain("DTEND:20270421T193000Z");
    expect(happens).toContain("STATUS:TENTATIVE");
    expect(happens).not.toContain("TRANSP:TRANSPARENT");
    const due = linesOf([{ ...at, kind: "payment", id: "p1", title: "The rest" }]);
    expect(due).toContain("DTSTART;VALUE=DATE:20270421");
    expect(due).toContain("TRANSP:TRANSPARENT");
  });

  it("has each day of a wedding as its own", () => {
    const day = { ...at, kind: "wedding", id: "w1", title: "Rhea & Aarav" } as const;
    const lines = linesOf([day, { ...day, day: "2027-04-22" }]);
    expect(lines).toContain("UID:wedding-w1-2027-04-21@ampm");
    expect(lines).toContain("UID:wedding-w1-2027-04-22@ampm");
  });

  it("leaves out who else does what, whose visit it is, and every place and note", () => {
    const theirs: CalendarEntry = {
      ...{ ...at, isMine: false },
      ...{ kind: "task", id: "t1", title: "Book the tasting", owner: "Meera" },
    };
    const text = linesOf([theirs, { ...at, ...visit, kind: "visit", id: "v1", title: "Lake" }]);
    expect(titles([theirs])).toEqual([]);
    expect(text.join("\n")).not.toMatch(/Meera|Kapoor|LOCATION|DESCRIPTION/);
  });
});
