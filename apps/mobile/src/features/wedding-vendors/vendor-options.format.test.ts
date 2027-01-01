import type { VendorAssignmentStatus, VendorPaperStanding } from "@ampm/core";

import {
  daysAsked,
  daysMark,
  daysWarning,
  optionAnswerLine,
  optionChip,
  optionStanding,
  optionSummary,
  vendorGroups,
  vendorRemindState,
  vendorsStanding,
  vendorWeddingChips,
  vendorWeddingMoney,
  whatFor,
} from "./vendor-options.format";
import {
  answerFixture,
  CHOSEN,
  EVERY,
  FREE,
  NOT_SENT,
  optionFixture,
  TAKEN,
  TURNED_DOWN,
  vendorWeddingFixture,
  WAITING,
} from "./wedding-vendors.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");
const SENT = "2026-11-03T06:30:00.000Z";
const ONE_WEDDING = vendorWeddingFixture();

describe("where a vendor stands", () => {
  const interested = answerFixture({ decision: "interested" });

  it.each([
    ["nothing was sent", optionFixture(), "Not sent yet", /^Only the team sees this\. Send it/],
    [
      "nobody wrote what it would do",
      optionFixture({ scopeText: null }),
      "Not sent yet",
      /Write what they would do/,
    ],
    [
      "the family has it",
      optionFixture({ presentedAt: SENT }),
      "Waiting for them",
      /^The family has had this since 3 Nov/,
    ],
    [
      "they are interested",
      optionFixture({ presentedAt: SENT, answer: interested }),
      "Interested",
      /^The family said on 5 November that they’re interested/,
    ],
    [
      "they chose it",
      CHOSEN,
      "Chosen",
      /^The family chose them on 5 November\. Once the price is agreed/,
    ],
    ["they turned it down", TURNED_DOWN, "Turned down", /^The family turned them down on 5 Nov/],
    [
      "AMPM took it off",
      optionFixture({ status: "cancelled", cancelReason: "Too dear" }),
      "Taken off",
      /“Too dear”$/,
    ],
  ])("when %s", (_when, option, chip, standing) => {
    expect(optionChip(option).label).toBe(chip);
    expect(optionStanding(option, NOW)).toMatch(standing);
  });

  it("says what the family said and when, and who wrote it down for them", () => {
    expect(optionAnswerLine(answerFixture(), NOW)).toBe("Chose them, 5 November");
    const recordedBy = { id: "018f0000-0000-7000-8000-000000000001", name: "Vinay" };
    expect(optionAnswerLine(answerFixture({ decision: "shortlisted", recordedBy }), NOW)).toBe(
      "Put them on the shortlist, 5 November. Written down by Vinay",
    );
  });

  it("says on the vendor's own page only whether the family has been shown it", () => {
    const chips = (status: VendorAssignmentStatus, isPresented: boolean) =>
      vendorWeddingChips({ ...ONE_WEDDING, status, isPresented }).map(({ label }) => label);
    expect(chips("option", false)).toEqual(["Not sent yet"]);
    expect(chips("option", true)).toEqual(["With the family"]);
    expect(chips("selected", true)).toEqual(["Chosen"]);
  });

  it("says on that page that a contract is missing, only once the family chose them", () => {
    const chips = (status: VendorAssignmentStatus, contract: VendorPaperStanding) =>
      vendorWeddingChips({ ...ONE_WEDDING, status, contract, cost: null }).map(
        ({ label }) => label,
      );
    expect(chips("option", "none")).toEqual(["With the family"]);
    expect(chips("selected", "none")).toEqual(["Chosen", "No contract yet"]);
    expect(chips("selected", "unsigned")).toEqual(["Chosen", "Contract not signed"]);
    expect(chips("contracted", "signed")).toEqual(["Contract signed"]);
    expect(chips("cancelled", "none")).toEqual(["Taken off"]);
  });

  it("says what AMPM pays them and has paid, as far as its reader may know", () => {
    const inr = (rupees: number) => ({ minor: rupees * 100, currency: "INR" as const });
    const signed = { ...ONE_WEDDING, contract: "signed" as const, cost: inr(640_000) };
    expect(vendorWeddingMoney(ONE_WEDDING)).toBeNull();
    expect(vendorWeddingMoney(signed)).toBe("We pay ₹6,40,000");
    expect(vendorWeddingMoney({ ...signed, paid: inr(0) })).toBe("We pay ₹6,40,000");
    expect(vendorWeddingMoney({ ...signed, paid: inr(320_000) })).toBe(
      "We pay ₹6,40,000, ₹3,20,000 paid",
    );
  });
});

describe("reminding the family", () => {
  const sent = optionFixture({ presentedAt: SENT });

  it("is offered while they have something to choose, once a day", () => {
    expect(vendorRemindState([sent], NOW)).toEqual({ label: "Remind them", canSend: true });
    const reminded = { ...sent, remindedAt: "2026-11-06T04:30:00.000Z" };
    expect(vendorRemindState([reminded], NOW)).toEqual({
      label: "Reminded today",
      canSend: false,
    });
    const yesterday = { ...sent, remindedAt: "2026-11-05T04:30:00.000Z" };
    expect(vendorRemindState([yesterday], NOW)?.canSend).toBe(true);
  });

  it("waits a day after they were sent", () => {
    const today = { ...sent, presentedAt: "2026-11-06T04:30:00.000Z" };
    expect(vendorRemindState([today], NOW)).toEqual({
      label: "Remind from tomorrow",
      canSend: false,
    });
  });

  it("is nothing once they have nothing left to choose", () => {
    expect(vendorRemindState([NOT_SENT, CHOSEN, TURNED_DOWN], NOW)).toBeNull();
    // Somebody else is chosen for the same work already.
    expect(vendorRemindState([CHOSEN, sent], NOW)).toBeNull();
  });
});

describe("their days", () => {
  it("names the most pressing thing in the list, and all of them on the page", () => {
    expect(daysMark(WAITING)).toEqual({ label: "Booked those days", tone: "danger" });
    expect(daysMark(CHOSEN)).toBeNull();
    // Someone who may not read when a vendor is free is told nothing.
    expect(daysMark(optionFixture())).toBeNull();
    expect(daysWarning({ ...TAKEN, warnings: [...TAKEN.warnings] })).toBe(
      "They said they’re booked on those days. Another of AMPM’s weddings has them on those days.",
    );
    expect(daysWarning({ ...FREE, warnings: [] })).toBeNull();
  });

  it("gives one day or several", () => {
    expect(daysAsked(TAKEN)).toBe("13 February 2027");
    expect(daysAsked(FREE)).toBe("12 to 14 February 2027");
    expect(whatFor(WAITING, NOW)).toBe("Sangeet, 13 Feb");
    expect(whatFor(CHOSEN, NOW)).toBe("The whole wedding");
  });
});

describe("the wedding's vendors together", () => {
  it("counts those that stand, and none that is gone", () => {
    expect(vendorsStanding(EVERY)).toBe("One chosen, one with the family and one not sent yet.");
    expect(vendorsStanding([TURNED_DOWN])).toBe("Nobody is offered at the moment.");
  });

  it("puts each under what it does, with those that are gone left out", () => {
    const groups = vendorGroups(EVERY).map(({ category, options }) => [
      category.name,
      options.map(({ vendor }) => vendor.name),
    ]);
    expect(groups).toEqual([
      ["Photography", ["Monsoon Frames", "Second Shutter"]],
      ["Catering", ["Copper Pot"]],
    ]);
    expect(vendorGroups([TURNED_DOWN])).toEqual([]);
  });

  it("says that the family wrote and waits for a reply", () => {
    const wrote = optionSummary({ ...WAITING, isAwaitingReply: true }, NOW);
    expect(wrote).toContain("they wrote");
    expect(optionSummary(WAITING, NOW)).not.toContain("they wrote");
  });

  it("reads a row in one breath", () => {
    expect(optionSummary(WAITING, NOW)).toBe(
      "Second Shutter, Sangeet, 13 Feb, Waiting for them, Booked those days",
    );
    expect(optionSummary(NOT_SENT, NOW)).toContain("Not asked about the days");
  });
});
