import type { HotelProposalLineClientView, HotelRateItemType } from "@ampm/core";

import { DEPOSIT, SHARED_PROPOSAL } from "./consultancy.fixtures";
import {
  acceptRows,
  answerLine,
  depositDue,
  ifYouSayYes,
  lineShares,
  lineUnits,
  proposalChanges,
  proposalChip,
  taxNote,
  versionBefore,
} from "./proposal-page.format";

const NOW = new Date("2026-12-21T06:30:00.000Z");
const inr = (minor: number) => ({ minor, currency: "INR" as const });

const line = (
  itemType: HotelRateItemType,
  description: string,
  quantity: number,
  unit: number,
): HotelProposalLineClientView => ({
  id: `${itemType}-${description}`,
  itemType,
  description,
  quantity,
  unitAmount: inr(unit),
  totalAmount: inr(unit * quantity),
});

const ROOMS = line("room_rate", "Rooms, 3 nights", 80, 5_850_000);
const DINNER = line("per_plate_veg", "Dinner", 300, 350_000);
const LAWN = line("venue_rental", "The lawn", 1, 90_000_000);
const FIRST = {
  ...SHARED_PROPOSAL,
  id: "v1",
  versionNumber: 1,
  status: "superseded" as const,
  validUntil: "2027-01-05",
  lines: [{ ...ROOMS, quantity: 85, totalAmount: inr(85 * 5_850_000) }, LAWN],
};
const SECOND = {
  ...SHARED_PROPOSAL,
  id: "v2",
  versionNumber: 2,
  validUntil: "2027-01-09",
  lines: [ROOMS, DINNER],
};

describe("the chip on a version", () => {
  it("says how long an open one stands, gold at a desk", () => {
    expect(proposalChip(SECOND, NOW)).toEqual({ label: "Valid to 9 Jan", tone: "neutral" });
    expect(proposalChip(SECOND, NOW, true)).toEqual({ label: "Until 9 Jan", tone: "danger" });
  });

  it("says when it is past its day, and otherwise what became of it", () => {
    const past = { ...SECOND, validUntil: "2026-12-20" };
    expect(proposalChip(past, NOW)).toEqual({ label: "Expired", tone: "neutral" });
    expect(proposalChip({ ...past, status: "accepted" }, NOW).label).toBe("Accepted");
    expect(proposalChip({ ...SECOND, validUntil: null }, NOW).label).toBe("Waiting for you");
  });
});

describe("what a version costs", () => {
  it("shows what one of many costs, and nothing for a single thing", () => {
    expect(lineUnits(ROOMS)).toBe("80 × ₹58,500");
    expect(lineUnits(LAWN)).toBeNull();
  });

  it("says whether the taxes are in it, as far as its lines tell", () => {
    expect(taxNote([ROOMS])).toBe("Before taxes");
    expect(taxNote([ROOMS, line("tax", "GST", 1, 100)])).toBe("With taxes");
    expect(taxNote([])).toBeNull();
  });

  it("gives each line a colour, the fourth and every later one the last", () => {
    const fills = lineShares([ROOMS, DINNER, LAWN, ROOMS, DINNER]).map(({ fill }) => fill);
    expect(new Set(fills.slice(0, 4)).size).toBe(4);
    expect(fills[4]).toBe(fills[3]);
  });
});

describe("what a version changed", () => {
  it("has a row for each part that moved, and one for longer to decide", () => {
    expect(proposalChanges(SECOND, FIRST)).toEqual([
      {
        key: "Rooms",
        label: "Rooms",
        title: "₹2,92,500 less than version 1",
        detail: "80 instead of 85",
      },
      { key: "Food", label: "Food", title: "Added", detail: "Dinner" },
      { key: "Venues", label: "Venues", title: "Taken out", detail: "The lawn" },
      {
        key: "hold",
        label: "Hold",
        title: "Four more days to decide",
        detail: "Until 9 January 2027",
      },
    ]);
  });

  it("says nothing of what stayed, or of a day that is no later", () => {
    expect(proposalChanges({ ...FIRST, status: "shared" }, FIRST)).toEqual([]);
  });

  it("compares with the version shared just before it", () => {
    const third = { ...SECOND, id: "v3", versionNumber: 3 };
    expect(versionBefore(third, [FIRST, third, SECOND])?.id).toBe("v2");
    expect(versionBefore(FIRST, [FIRST, SECOND])).toBeUndefined();
  });
});

describe("the deposit and the answer", () => {
  it("finds the advance that is still to be paid", () => {
    expect(depositDue([{ ...DEPOSIT, milestoneType: "contract_sent" }, DEPOSIT])).toBe(DEPOSIT);
    expect(depositDue([{ ...DEPOSIT, status: "done" }])).toBeUndefined();
    expect(depositDue([{ ...DEPOSIT, status: "cancelled" }])).toBeUndefined();
  });

  it("says what a yes sets going, with only what AMPM has written down", () => {
    expect(ifYouSayYes(DEPOSIT, NOW)).toBe(
      "We book it with the hotel on these terms. You pay the deposit, ₹10,00,000, by 15 Jan.",
    );
    // The amount is AMPM's to show (W-14); the day may not be set.
    expect(ifYouSayYes({ ...DEPOSIT, amount: undefined, dueAt: null }, NOW)).toBe(
      "We book it with the hotel on these terms. You pay the deposit.",
    );
    expect(ifYouSayYes(undefined, NOW)).toBe(
      "We book it with the hotel on these terms. Each step after that shows here.",
    );
  });

  it("lists the steps of a yes in the order they come", () => {
    const labels = (deposit?: typeof DEPOSIT) =>
      acceptRows(80, deposit, NOW).map(({ label }) => label);
    expect(labels()).toEqual(["Now", "Then", "After that"]);
    expect(labels(DEPOSIT)).toEqual(["Now", "By 15 Jan", "Then", "After that"]);
    expect(acceptRows(null, undefined, NOW)[0]?.detail).toBe("On these terms");
  });

  it("repeats what the client answered, and when", () => {
    const at = (status: typeof SHARED_PROPOSAL.status, decidedAt: string | null = null) =>
      answerLine({ ...SHARED_PROPOSAL, status, decidedAt }, NOW);
    expect(at("accepted", "2026-12-20T09:00:00.000Z")).toBe(
      "You said yes on 20 Dec. We’re booking it.",
    );
    expect(at("declined")).toBe("You said no.");
    expect(at("revision_requested")).toBe("You asked for changes. We’ll send a new version.");
    expect(at("shared")).toBeNull();
  });
});
