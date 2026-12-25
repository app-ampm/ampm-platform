import { describe, expect, it } from "vitest";

import { NEVER_ASKED, type HomeAsks } from "../messages/guest-asks.repository.js";
import { whyCall, type CallRules, type OpenHome } from "./why-call.js";

const RULES: CallRules = {
  today: "2026-11-20",
  replyBy: null,
  policy: { everyDays: 7, times: 2, callAfterDays: 2 },
};
const at = (day: string): Date => new Date(`${day}T06:30:00.000Z`);
const INVITED: HomeAsks = {
  ...NEVER_ASKED,
  invitedOn: "2026-11-01",
  askedAt: at("2026-11-01"),
};
const home = (extra: Partial<OpenHome> = {}): OpenHome => ({
  hasUnanswered: true,
  maybeAt: null,
  hasReplied: false,
  asks: INVITED,
  lastCall: null,
  ...extra,
});
type Call = NonNullable<OpenHome["lastCall"]>;
const called = (outcome: Call["outcome"], callAgainOn: string | null = null): Call => ({
  outcome,
  calledAt: at("2026-11-18"),
  callAgainOn,
});

describe("whom to call, why and from when (TW-53, D-375)", () => {
  it("leaves the reminders their time first", () => {
    expect(whyCall(home(), RULES)).toEqual({ reason: "quiet", from: "2026-11-17" });
    expect(whyCall(home({ asks: NEVER_ASKED }), RULES)).toBeNull();
  });

  it("does not wait once the last day to answer is over, for one that was never written to either", () => {
    const rules = { ...RULES, replyBy: "2026-11-10" };
    const late = { reason: "last_day", from: "2026-11-11" };
    expect(whyCall(home(), rules)).toEqual(late);
    expect(whyCall(home({ asks: NEVER_ASKED }), rules)).toEqual(late);
  });

  it("calls at once whom a message did not reach", () => {
    const asks = { ...INVITED, failedAt: at("2026-11-08") };
    expect(whyCall(home({ asks }), RULES)).toEqual({ reason: "not_arrived", from: "2026-11-08" });
  });

  it("calls whoever replied and was asked to more since, as their link takes no second reply", () => {
    expect(whyCall(home({ hasReplied: true }), RULES)).toEqual({
      reason: "new_function",
      from: RULES.today,
    });
  });

  it("comes back to a maybe after a while", () => {
    const maybe = home({ hasUnanswered: false, maybeAt: at("2026-11-05") });
    expect(whyCall(maybe, RULES)).toEqual({ reason: "maybe", from: "2026-11-12" });
  });

  it("goes by what came of the last call", () => {
    const after = (lastCall: Call, extra: Partial<OpenHome> = {}) =>
      whyCall(home({ lastCall, ...extra }), RULES);
    expect(after(called("call_back", "2026-11-22"))).toEqual({
      reason: "asked_back",
      from: "2026-11-22",
    });
    expect(after(called("no_answer"))).toEqual({ reason: "no_answer", from: "2026-11-19" });
    expect(after(called("answered"))).toEqual({ reason: "still_open", from: "2026-11-25" });
    const maybe = { hasUnanswered: false, maybeAt: at("2026-11-18") };
    expect(after(called("answered"), maybe)).toEqual({ reason: "maybe", from: "2026-11-25" });
    expect(after(called("wrong_number"))).toEqual({ reason: "wrong_number", from: "2026-11-18" });
  });

  it("forgets a wrong number once a message went to another", () => {
    const asks = { ...INVITED, reminders: 1, remindedOn: "2026-11-19", askedAt: at("2026-11-19") };
    expect(whyCall(home({ lastCall: called("wrong_number"), asks }), RULES)).toEqual({
      reason: "quiet",
      from: "2026-11-21",
    });
  });
});
