import type { SupplierContract } from "@ampm/core";

import { contractMoveWords } from "./contract-moves";
import {
  amountWords,
  contractDays,
  contractMark,
  contractStanding,
  contractSummary,
  signingNeeds,
} from "./contracts.format";
import { PLANNING, SIGNED, WITH_FLORIST, WITH_PALACE } from "./wedding-contracts.test-utils";

const withLines = (...statuses: SupplierContract["lines"][number]["status"][]) => ({
  ...WITH_PALACE,
  lines: statuses.map((status, index) => ({ id: `${index}`, title: `Line ${index + 1}`, status })),
});

describe("what the team reads of a contract (D-324)", () => {
  it("says which way the money goes", () => {
    expect(amountWords(PLANNING)).toBe("They pay ₹24,00,000");
    expect(amountWords(WITH_PALACE)).toBe("We pay ₹8,20,000");
  });

  it.each([
    [null, null, null],
    ["2027-02-12", null, "From 12 February 2027"],
    [null, "2027-02-14", "Until 14 February 2027"],
    ["2027-02-12", "2027-02-14", "12 to 14 February 2027"],
  ])("says the days it runs over: %s to %s", (startDate, endDate, words) => {
    expect(contractDays({ startDate, endDate })).toBe(words);
  });

  it("sums one up for a screen reader", () => {
    expect(contractSummary(WITH_PALACE)).toBe(
      "Rooms and the hall for three days, Raj Niwas Palace, 12 to 14 February 2027, We pay ₹8,20,000, Sent, not signed",
    );
    expect(contractSummary(WITH_FLORIST)).toBe(
      "Flowers for the sangeet, Marigold Lane, We pay ₹3,00,000, Draft",
    );
  });
});

describe("where a contract stands in a list", () => {
  const now = new Date("2026-11-06T06:30:00.000Z");

  it("has the day it was signed, and calls for somebody while it is out for a signature", () => {
    expect(contractMark(SIGNED, now)).toEqual({ label: "Signed 5 Nov", tone: "success" });
    expect(contractMark({ ...SIGNED, signedAt: null }, now).label).toBe("Signed");
    expect(contractMark({ ...SIGNED, status: "active" }, now).label).toBe("Under way");
    expect(contractMark(WITH_PALACE, now)).toEqual({ label: "Sent, not signed", tone: "danger" });
  });
});

describe("what a contract needs before it is signed", () => {
  it("is the family's yes to every line it pays for, then its paper", () => {
    expect(signingNeeds(withLines("approved", "draft"))).toMatch(/hasn’t said yes to “Line 2” yet/);
    expect(signingNeeds(withLines("proposed", "draft", "draft"))).toMatch(
      /yes to “Line 1” and 2 more yet/,
    );
    expect(signingNeeds({ ...WITH_PALACE, file: null })).toBe(
      "Attach the signed copy, and it can be marked as signed.",
    );
    expect(signingNeeds(WITH_PALACE)).toBeNull();
  });

  it("is only the paper for the client's, which pays for no line", () => {
    expect(signingNeeds(PLANNING)).toMatch(/^Attach the signed copy/);
  });
});

describe("where a contract stands", () => {
  it.each([
    [WITH_FLORIST, /^Not signed yet\. The family hasn’t said yes to “Flowers” yet\./],
    [WITH_PALACE, /^Raj Niwas Palace has it to sign\. Mark it as signed once both sides have\.$/],
    [SIGNED, /^Signed on 5 November 2026, so its terms are settled\.$/],
    [{ ...SIGNED, status: "active" }, /^Under way\. It was signed on 5 November 2026\.$/],
    [{ ...SIGNED, status: "completed" }, /^Everything in it is done\./],
    [
      { ...SIGNED, status: "terminated", endReason: "They closed the hall" },
      /^Ended: “They closed the hall”$/,
    ],
  ] as const)("%#", (contract, words) => {
    expect(contractStanding(contract)).toMatch(words);
  });
});

describe("what is said before a contract is moved", () => {
  it("names what signing settles, and the hotel's step it marks done", () => {
    const { description } = contractMoveWords("signed", WITH_PALACE);
    expect(description).toContain("so are the amounts of the budget lines it pays for");
    expect(description).toContain("“Contract signed” step of the hotel’s enquiry is marked done");
  });

  it("says nothing of lines or a hotel where there are none", () => {
    expect(contractMoveWords("signed", PLANNING).description).toBe(
      "Its terms are settled from then on. To change them, you’d end it and write another.",
    );
    expect(contractMoveWords("terminated", PLANNING).description).toBe(
      "It stays here as the record, and nothing about it can be changed after this.",
    );
  });

  it("takes the hotel's step back only from one that was signed", () => {
    expect(contractMoveWords("terminated", SIGNED).description).toContain("is taken back");
    expect(contractMoveWords("terminated", WITH_PALACE).description).not.toContain("taken back");
  });

  it("says that marking one as sent sends nothing", () => {
    expect(contractMoveWords("sent", WITH_FLORIST).description).toBe(
      "It says Marigold Lane has it to sign. Nothing is sent to them from here.",
    );
  });
});
