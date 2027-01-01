import { leadNextStep } from "./lead-next-step";
import { leadFixture } from "./sales.test-utils";

/** Monday 21 December 2026, 11:30, on the device's own clock. */
const NOW = new Date(2026, 11, 21, 11, 30);
const at = (day: number, month = 11, year = 2026): string =>
  new Date(year, month, day, 9).toISOString();

const owned = { ownerUserId: "018f0000-0000-7000-8000-00000000cafe", ownerName: "Sana Verma" };
const step = (overrides: Parameters<typeof leadFixture>[0]) =>
  leadNextStep(leadFixture({ ...owned, ...overrides }), NOW);

describe("leadNextStep", () => {
  it("wants somebody to have the lead before anything else, a due call too", () => {
    const nobody = { ownerUserId: null, ownerName: null };
    expect(step(nobody)).toMatchObject({ kind: "owner", title: "Nobody looks after Rohit yet" });
    expect(step({ ...nobody, nextFollowUpAt: at(18) }).kind).toBe("owner");
  });

  it("says the call that is due, today's and one that is late", () => {
    const today = { status: "contacted", nextFollowUpAt: at(21) } as const;
    expect(step(today)).toMatchObject({ kind: "due", title: "Call Rohit today" });
    expect(step({ ...today, nextFollowUpAt: at(19) }).title).toBe("The call was due 19 December");
  });

  it("says the call that is planned, with the year once it is far off", () => {
    expect(step({ nextFollowUpAt: at(24) })).toMatchObject({
      kind: "planned",
      title: "Call Rohit on 24 December",
    });
    expect(step({ nextFollowUpAt: at(3, 0, 2028) }).title).toBe("Call Rohit on 3 January 2028");
  });

  it("asks for the first call of a new lead, and for a plan of any other", () => {
    expect(step({ createdAt: at(20) })).toMatchObject({
      kind: "first",
      title: "Make the first call",
      words:
        "They came in yesterday and asked for a demo. Add a note once you’ve spoken, and pick when to call again.",
    });
    expect(step({ createdAt: at(20), requestedDemo: false }).words).toMatch(
      /^They came in yesterday\. /,
    );
    expect(step({ status: "demo_accessed" })).toMatchObject({
      kind: "none",
      title: "Plan the next call",
    });
  });
});
