import {
  isCallDue,
  leadCardLabel,
  leadSignals,
  leadToStartWith,
  leadsByStage,
  pipelineSummary,
} from "./lead-signals";
import { leadFixture, SECOND_LEAD_ID } from "./sales.test-utils";

/** Monday 21 December 2026, 11:30, on the device's own clock. */
const NOW = new Date(2026, 11, 21, 11, 30).getTime();
const at = (day: number, hour = 9): string => new Date(2026, 11, day, hour).toISOString();

const owned = { ownerUserId: "018f0000-0000-7000-8000-00000000cafe", ownerName: "Sana Verma" };
const texts = (overrides: Parameters<typeof leadFixture>[0]): string[] =>
  leadSignals(leadFixture({ requestedDemo: false, ...overrides }), NOW).map(({ text }) => text);

describe("isCallDue", () => {
  it("is due all of its day and after, and never once the lead has left the pipeline", () => {
    expect(isCallDue(leadFixture({ nextFollowUpAt: at(21, 23) }), NOW)).toBe(true);
    expect(isCallDue(leadFixture({ nextFollowUpAt: at(18) }), NOW)).toBe(true);
    expect(isCallDue(leadFixture({ nextFollowUpAt: at(22, 0) }), NOW)).toBe(false);
    expect(isCallDue(leadFixture({ nextFollowUpAt: null }), NOW)).toBe(false);
    expect(isCallDue(leadFixture({ status: "closed", nextFollowUpAt: at(18) }), NOW)).toBe(false);
  });
});

describe("leadSignals", () => {
  it("says the next call, today's, and one that is late", () => {
    expect(texts({ nextFollowUpAt: at(24) })).toEqual(["Call on 24 December"]);
    expect(texts({ nextFollowUpAt: at(21, 16) })).toEqual(["Call today"]);
    expect(texts({ nextFollowUpAt: at(19) })).toEqual(["Call was due 19 December"]);
    const [late] = leadSignals(leadFixture({ nextFollowUpAt: at(19) }), NOW);
    expect(late?.isAlert).toBe(true);
  });

  it("gives a new lead a first step and the day it came, and says that any other has none", () => {
    expect(texts({ createdAt: at(21, 8) })).toEqual(["Give it to someone", "Came in today"]);
    expect(texts({ createdAt: at(20) })).toEqual(["Give it to someone", "Came in yesterday"]);
    expect(texts({ ...owned, createdAt: at(14) })).toEqual([
      "Make the first call",
      "Came in 14 December",
    ]);
    expect(texts({ status: "contacted" })).toEqual(["No next step"]);
  });

  it("says when a lead whose demo opened by itself came in, until somebody takes them (D-442)", () => {
    const inDemo = { status: "demo_accessed", createdAt: at(21, 8), requestedDemo: true } as const;
    expect(texts(inDemo)).toEqual(["Give it to someone", "Came in today"]);
    expect(texts({ ...inDemo, ...owned })).toEqual(["No next step"]);
  });

  it("adds an unanswered wish for a demo and a possible duplicate", () => {
    const duplicateOfLeadId = SECOND_LEAD_ID;
    expect(texts({ createdAt: at(21, 8), requestedDemo: true, duplicateOfLeadId })).toEqual([
      "Give it to someone",
      "Came in today",
      "Asked for a demo",
      "Maybe a duplicate",
    ]);
    expect(texts({ ...owned, status: "demo_offered", requestedDemo: true })).toEqual([
      "No next step",
    ]);
  });

  it("ends with the day they joined, or why it closed", () => {
    expect(texts({ status: "converted", convertedAt: at(3) })).toEqual(["Joined 3 December"]);
    expect(texts({ status: "closed", closedReason: "Chose another planner" })).toEqual([
      "Chose another planner",
    ]);
    expect(texts({ status: "closed" })).toEqual(["Closed"]);
  });
});

describe("where to start", () => {
  const late = leadFixture({ ...owned, id: "late", name: "Meera Shah", nextFollowUpAt: at(18) });
  const today = leadFixture({ ...owned, id: "today", name: "Tara Rao", nextFollowUpAt: at(21) });
  const newest = leadFixture({ id: "newest", name: "Rohit Malhotra", createdAt: at(21, 8) });
  const oldest = leadFixture({ id: "oldest", name: "Kabir Jain", createdAt: at(14) });

  it("starts with the call longest due, then the new lead nobody has taken the longest", () => {
    expect(leadToStartWith([newest, today, late, oldest], NOW)?.id).toBe("late");
    expect(leadToStartWith([newest, oldest], NOW)?.id).toBe("oldest");
    const inDemo = leadFixture({ id: "demo", status: "demo_accessed", createdAt: at(13) });
    expect(leadToStartWith([newest, oldest, inDemo], NOW)?.id).toBe("demo");
    expect(leadToStartWith([leadFixture(owned)], NOW)).toBeNull();
  });

  it("sums the day up in a line", () => {
    expect(pipelineSummary([newest, today, late], NOW)).toBe(
      "Two need a call today. Start with Meera.",
    );
    expect(pipelineSummary([today], NOW)).toBe("One needs a call today. Start with Tara.");
    expect(pipelineSummary([newest, oldest], NOW)).toBe("Nobody looks after Kabir yet.");
    expect(pipelineSummary([leadFixture(owned)], NOW)).toBe("No call is due today.");
    expect(pipelineSummary([], NOW)).toBeUndefined();
  });

  it("groups the leads by stage in the order they arrived", () => {
    const contacted = leadFixture({ id: "contacted", status: "contacted" });
    const stages = leadsByStage([newest, contacted, oldest]);
    expect(stages.get("new")?.map(({ id }) => id)).toEqual(["newest", "oldest"]);
    expect(stages.get("contacted")?.map(({ id }) => id)).toEqual(["contacted"]);
    expect(stages.get("closed")).toBeUndefined();
  });

  it("reads a card out whole, since it is one button", () => {
    expect(leadCardLabel(late, NOW)).toBe(
      "Meera Shah, New, Udaipur or Goa, December 2027, 250 guests, Call was due 18 December, Asked for a demo, looked after by Sana Verma",
    );
    expect(leadCardLabel(newest, NOW)).toMatch(/, no owner$/);
  });
});
