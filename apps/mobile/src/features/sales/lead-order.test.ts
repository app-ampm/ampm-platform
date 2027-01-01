import { inOrderOfNeed, leadPlace, leadsToCallFirst, shownLeads } from "./lead-order";
import { countStages, parseStage } from "./lead-stage";
import { leadFixture } from "./sales.test-utils";

/** Monday 21 December 2026, 11:30, on the device's own clock. */
const NOW = new Date(2026, 11, 21, 11, 30).getTime();
const at = (day: number): string => new Date(2026, 11, day, 9).toISOString();
const OWNER = { ownerUserId: "018f0000-0000-7000-8000-00000000cafe", ownerName: "Sana Verma" };

type Overrides = NonNullable<Parameters<typeof leadFixture>[0]>;
const lead = (name: string, overrides: Overrides) =>
  leadFixture({ id: `lead-${name}`, name, ...overrides });

const calm = lead("calm", { ...OWNER, status: "contacted", nextFollowUpAt: at(28) });
const calmer = lead("calmer", { ...OWNER, status: "introduction_shared", nextFollowUpAt: at(29) });
const left = lead("left", { ...OWNER, status: "closed", nextFollowUpAt: at(10) });
const joined = lead("joined", { ...OWNER, status: "converted" });
const stuck = lead("stuck", { ...OWNER, status: "demo_offered" });
const unowned = lead("unowned", { createdAt: at(20) });
const unownedLonger = lead("unowned longer", { createdAt: at(18) });
const inDemo = lead("in the demo", { status: "demo_accessed", createdAt: at(19) });
const dueToday = lead("due today", { ...OWNER, status: "follow_up", nextFollowUpAt: at(21) });
const overdue = lead("overdue", { ...OWNER, status: "contacted", nextFollowUpAt: at(17) });

const names = (leads: readonly { readonly name: string }[]): string[] =>
  leads.map(({ name }) => name);

describe("the order of need", () => {
  it("has the calls due first, then those with no owner, then those with no next step", () => {
    const all = [
      calm,
      left,
      stuck,
      unowned,
      inDemo,
      joined,
      dueToday,
      unownedLonger,
      calmer,
      overdue,
    ];
    expect(names(inOrderOfNeed(all, NOW))).toEqual([
      "overdue",
      "due today",
      "unowned longer",
      "in the demo",
      "unowned",
      "stuck",
      "calm",
      "calmer",
      "left",
      "joined",
    ]);
  });

  it("puts only those that need something first on a phone, and four at most", () => {
    expect(names(leadsToCallFirst([calm, stuck, overdue, joined], NOW))).toEqual([
      "overdue",
      "stuck",
    ]);
    const many = [stuck, unowned, unownedLonger, dueToday, overdue];
    expect(names(leadsToCallFirst(many, NOW))).toEqual([
      "overdue",
      "due today",
      "unowned longer",
      "unowned",
    ]);
    expect(leadsToCallFirst([calm, calmer], NOW)).toEqual([]);
  });
});

it("leaves the closed ones out until they are asked for", () => {
  expect(names(shownLeads([calm, left], undefined, false))).toEqual(["calm"]);
  expect(names(shownLeads([calm, left], undefined, true))).toEqual(["calm", "left"]);
  expect(names(shownLeads([left], "closed", false))).toEqual(["left"]);
});

it("says where and when without the guests, who have a column", () => {
  expect(leadPlace(leadFixture())).toBe("Udaipur or Goa, December 2027");
  expect(
    leadPlace(
      leadFixture({ destinationText: null, tentativeDateFrom: null, tentativeDateTo: null }),
    ),
  ).toBe("No plans given yet");
});

describe("the stage in the address", () => {
  it("reads a stage there is, and none from anything else", () => {
    expect(parseStage("new")).toBe("new");
    expect(parseStage("demo_offered")).toBe("demo_offered");
    expect(parseStage("everyone")).toBeUndefined();
    expect(parseStage(undefined)).toBeUndefined();
  });

  it("counts every stage in its order, the empty ones too", () => {
    const counts = countStages([stuck, unowned, unownedLonger]);
    expect(counts.map(({ status }) => status)[0]).toBe("new");
    expect(counts.filter(({ count }) => count > 0)).toEqual([
      { status: "new", count: 2 },
      { status: "demo_offered", count: 1 },
    ]);
  });
});
