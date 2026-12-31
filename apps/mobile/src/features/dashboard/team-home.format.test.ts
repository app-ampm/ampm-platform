import type { CalendarEntry, StaffDashboard } from "@ampm/core";

import { DEPOSIT, SANGEET } from "../calendar/calendar.test-utils";
import type { InboxItem } from "../inbox/inbox.format";
import { COUNTS } from "../tasks/tasks.test-utils";
import { NO_VIEWS } from "../wedding-payments/wedding-payments.test-utils";
import {
  daysAhead,
  evenRows,
  firstThings,
  homeFigures,
  isAhead,
  isOwed,
  nextFunction,
  nextToAnswer,
  theirDay,
  type HomeFacts,
} from "./team-home.format";
import { BUSY_DAY, EMPTY_DAY, FAMILIES_OWE } from "./team-home.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");
const NO_LISTS: StaffDashboard = {
  leads: null,
  enquiries: null,
  hotels: null,
  subscriptions: null,
};

/** Someone who wrote so many minutes ago. */
const item = (who: string, minutes: number, rest: Partial<InboxItem> = {}): InboxItem => ({
  key: who,
  kind: "chat",
  who,
  line: "Is March too warm?",
  holder: null,
  since: new Date(NOW.getTime() - minutes * 60_000).toISOString(),
  isLate: false,
  canAnswer: true,
  href: `/chat/${who}`,
  ...rest,
});

const facts = (rest: Partial<HomeFacts> = {}): HomeFacts => ({
  kinds: [],
  items: [],
  more: [],
  day: NO_LISTS,
  mine: undefined,
  everyones: undefined,
  families: undefined,
  now: NOW,
  ...rest,
});
const figures = (rest: Partial<HomeFacts>, isOnWeddings = false) =>
  homeFigures(facts(rest), isOnWeddings).map(
    ({ label, count, note }) => `${count} ${label}. ${note}`,
  );

describe("who is answered next", () => {
  it("is whoever is late, though others have waited longer", () => {
    const late = item("Sana", 41, { isLate: true });
    expect(nextToAnswer([item("Rhea", 1500, { kind: "enquiry" }), late])).toBe(late);
  });

  it("is then the longest wait that no colleague has taken", () => {
    const own = item("Rohit", 30, { holder: "You" });
    expect(nextToAnswer([item("Rhea", 90, { holder: "Sonal" }), own])).toBe(own);
    const theirs = item("Rhea", 90, { holder: "Sonal" });
    expect(nextToAnswer([theirs])).toBe(theirs);
    expect(nextToAnswer([])).toBeUndefined();
  });

  it("is never someone the reader may only read about", () => {
    const enquiry = item("Rhea", 1500, { kind: "enquiry", canAnswer: false });
    const own = item("Rohit", 30);
    expect(nextToAnswer([enquiry, own])).toBe(own);
    expect(nextToAnswer([enquiry])).toBeUndefined();
    expect(firstThings(facts({ items: [enquiry] }))).toEqual([]);
  });
});

describe("what comes first", () => {
  it("is who waits, money that is late, then the lists that hold something, three at most", () => {
    const things = firstThings(
      facts({ items: [item("Sana", 41, { isLate: true })], families: FAMILIES_OWE, day: BUSY_DAY }),
    );
    expect(things.map(({ over, title, detail, action }) => [over, title, detail, action])).toEqual([
      ["Late, waiting 41 min", "Answer Sana", "Is March too warm?", "Answer"],
      ["Money", "₹18,00,000 is late", "Two payments from families", "See them"],
      ["Hotels", "Three hotels have old rates", "Last checked more than 90 days ago", "Check them"],
    ]);
  });

  it("says whose it is when a colleague has taken it", () => {
    const [first] = firstThings(facts({ items: [item("Sana", 90, { holder: "Sonal" })] }));
    expect(first?.over).toBe("Waiting 1 h, with Sonal");
  });

  it("speaks of one as one", () => {
    const day = {
      ...EMPTY_DAY,
      leads: { new: 1, newThisWeek: 1 },
      subscriptions: { expiring: 1, noticeDays: 7 },
    };
    const families = { ...FAMILIES_OWE, late: { ...FAMILIES_OWE.late, count: 1 } };
    const things = firstThings(facts({ day, families }));
    expect(things.map(({ title, action }) => [title, action])).toEqual([
      ["₹18,00,000 is late", "See it"],
      ["One new lead", "Read it"],
      ["One subscription ends soon", "See it"],
    ]);
  });

  it("is nothing on a day with nothing on it", () => {
    expect(firstThings(facts({ day: EMPTY_DAY, families: NO_VIEWS }))).toEqual([]);
  });
});

describe("the figures", () => {
  it("count every list the person has, and stay at nought", () => {
    const kinds = ["chat", "enquiry", "request"] as const;
    expect(figures({ kinds, day: EMPTY_DAY, mine: COUNTS, everyones: COUNTS })).toEqual([
      "0 Chats. Nobody waits",
      "0 Hotel requests. Nobody waits",
      "0 Requests. Nobody waits",
      "0 New leads. None this week",
      "0 Old rates. All are fresh",
      "0 Plans ending. Within seven days",
      "2 Tasks due. Two are yours",
    ]);
  });

  it("say what is late, who has waited longest, and which hotels have replied", () => {
    const items = [item("Rhea", 90, { kind: "request" }), item("Sana", 41, { isLate: true })];
    const day = { ...NO_LISTS, enquiries: { waiting: 7, hotelReplied: 2 } };
    expect(figures({ kinds: ["chat", "request"], items, day })).toEqual([
      "1 Chats. One is late",
      "7 Hotel requests. Two hotels replied",
      "1 Requests. Longest, 1 h",
    ]);
  });

  it("say that more wait than were read", () => {
    expect(figures({ kinds: ["chat"], items: [item("Sana", 5)], more: ["chat"] })).toEqual([
      "1+ Chats. Longest, 5 min",
    ]);
  });

  it("have the tasks first for whoever works on their own weddings, and none of theirs said so", () => {
    const none = { ...COUNTS, late: 0, today: 0 };
    expect(figures({ kinds: ["chat"], mine: none, everyones: COUNTS }, true)).toEqual([
      "2 Tasks due. None is yours",
      "0 Chats. Nobody waits",
    ]);
    expect(figures({ mine: none, everyones: none })).toEqual(["0 Tasks due. Nothing is due"]);
  });

  it("stand in rows as even as they come", () => {
    const sizes = (count: number, most: number) =>
      evenRows(Array.from({ length: count }), most).map(({ length }) => length);
    expect(sizes(7, 3)).toEqual([3, 2, 2]);
    expect(sizes(4, 3)).toEqual([2, 2]);
    expect(sizes(7, 4)).toEqual([4, 3]);
    expect(sizes(3, 3)).toEqual([3]);
    expect(sizes(0, 3)).toEqual([]);
  });
});

describe("the days ahead", () => {
  it("are fourteen from today in India", () => {
    expect(daysAhead(NOW)).toEqual({ from: "2026-11-06", to: "2026-11-19" });
    // Already the 7th in India, though not in London.
    expect(daysAhead(new Date("2026-11-06T19:00:00.000Z")).from).toBe("2026-11-07");
  });

  it("leave the tasks to their own place", () => {
    expect(isAhead({ kind: "task" })).toBe(false);
    expect(isAhead({ kind: "payment" })).toBe(true);
  });
});

it("keeps no count of a list whose page the person does not have", () => {
  expect(theirDay(BUSY_DAY, new Set(["/leads"]))).toEqual({ ...NO_LISTS, leads: BUSY_DAY.leads });
});

it("knows whether anything is late or due soon", () => {
  expect(isOwed(FAMILIES_OWE)).toBe(true);
  expect(isOwed(NO_VIEWS)).toBe(false);
  expect(isOwed(undefined)).toBe(false);
});

describe("the next function, over the photograph", () => {
  const at = (day: string, time: string | null): CalendarEntry => ({ ...SANGEET, day, time });
  const over = (entry: CalendarEntry): string | undefined => nextFunction([entry], NOW)?.over;

  it("says how far off it is, whose, and when", () => {
    expect(nextFunction([DEPOSIT, SANGEET], NOW)).toMatchObject({
      over: "Next function, in eight days",
      title: "Kapoor and Shah, Sangeet",
      detail: "Saturday 14 November, 19:30",
    });
    expect(over(at("2026-11-07", null))).toBe("Next function, tomorrow");
    expect(over(at("2026-11-06", "19:30"))).toBe("Next function, today");
  });

  it("leaves out one that has begun, and says nothing with none ahead", () => {
    expect(over(at("2026-11-06", "11:00"))).toBeUndefined();
    expect(nextFunction([DEPOSIT], NOW)).toBeUndefined();
  });
});
