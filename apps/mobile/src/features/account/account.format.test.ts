import type { MeResponse } from "@ampm/core";

import { NO_PLAN, TERM } from "../portal/portal.fixtures";
import { CLIENT, DEMO, STAFF } from "./account.fixtures";
import { contactFacts, personLine, planFacts } from "./account.format";

describe("personLine", () => {
  it("names a team member's roles as the rail does, not by their codes", () => {
    expect(personLine(STAFF)).toBe("Sales / Relationship Manager");
    expect(personLine({ ...STAFF, roles: [] })).toBe("AMPM’s team");
  });

  it("says which side a client speaks for, and nothing when the wedding does not say", () => {
    const [membership] = CLIENT.memberships;
    const groom: MeResponse = {
      ...CLIENT,
      memberships: membership ? [{ ...membership, clientSide: "groom" }] : [],
    };
    expect(personLine(CLIENT)).toBe("For the bride’s side");
    expect(personLine(groom)).toBe("For the groom’s side");
    expect(personLine({ ...CLIENT, memberships: [] })).toBeNull();
  });

  it("says a demo is one, whichever way the account is marked", () => {
    expect(personLine(DEMO)).toBe("Demo account");
    expect(personLine({ ...CLIENT, isDemo: true })).toBe("Demo account");
  });
});

describe("contactFacts", () => {
  it("shows how AMPM reaches them, and says plainly what is missing", () => {
    expect(contactFacts(DEMO).map(({ label, value }) => [label, value])).toEqual([
      ["Mobile", "+91 98765 43210"],
      ["Email", "Not on your account yet"],
    ]);
  });
});

describe("planFacts", () => {
  const hotels = (current: typeof NO_PLAN.current) =>
    planFacts({ ...NO_PLAN, current }, CLIENT).find(({ key }) => key === "search")?.value;

  it("says how long the hotels are open, or where the plan stands", () => {
    expect(hotels(TERM)).toBe("Open until 10 January 2027");
    expect(hotels({ ...TERM, status: "expired" })).toBe("Ended on 10 January 2027");
    expect(hotels({ ...TERM, status: "cancelled", endsAt: null })).toBe("Ended");
    expect(hotels({ ...TERM, status: "suspended" })).toBe("Paused");
    expect(hotels({ ...TERM, endsAt: null })).toBe("Open");
    expect(hotels(null)).toBe("Not started");
  });

  it("keeps what is open apart from what can only be read", () => {
    const facts = planFacts({ ...NO_PLAN, current: TERM }, CLIENT);
    expect(facts.find(({ key }) => key === "open")?.value).toBe(
      "Hotel discovery, Hotel assistance",
    );
    expect(facts.find(({ key }) => key === "read")?.value).toBe("Saved hotels");
    const none = planFacts(NO_PLAN, { ...CLIENT, entitlements: STAFF.entitlements });
    expect(none.map(({ key }) => key)).toEqual(["search"]);
  });
});
