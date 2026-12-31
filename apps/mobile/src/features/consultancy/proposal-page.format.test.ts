import { clientAmount, type HotelProposalLineClientView, type HotelRateItemType } from "@ampm/core";

import { DEPOSIT, SHARED_PROPOSAL } from "./consultancy.fixtures";
import {
  acceptRows,
  answerLine,
  depositDue,
  heldLine,
  ifYouSayYes,
  lineUnits,
  priceNote,
  priceParts,
  taxNote,
} from "./proposal-page.format";
import {
  changesTitle,
  proposalChanges,
  replacedLine,
  versionBefore,
} from "./version-difference.format";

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

describe("what stands beside a version's name", () => {
  it("says how long the hotel holds an open one's price", () => {
    expect(heldLine(SECOND, NOW)).toBe("Price held until 9 January");
  });

  it("says when it is past its day, and otherwise what became of it", () => {
    const past = { ...SECOND, validUntil: "2026-12-20" };
    expect(heldLine(past, NOW)).toBe("The price was held until 20 December");
    expect(heldLine({ ...past, status: "accepted" }, NOW)).toBe("Accepted");
    expect(heldLine({ ...SECOND, validUntil: null }, NOW)).toBe("Waiting for you");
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

  it("says what the total comes to before its taxes, where the lines add up to it", () => {
    const GST = line("tax", "GST 18%", 1, 100_000_000);
    const total = (minor: number) => ({ lines: [ROOMS, LAWN, GST], clientTotal: inr(minor) });
    expect(priceNote(total(658_000_000))).toBe("With taxes. Before them, it’s ₹55,80,000.");
    expect(priceNote(total(700_000_000))).toBe("With taxes.");
    expect(priceNote({ lines: [ROOMS], clientTotal: inr(1) })).toBe("Before taxes.");
    expect(priceNote({ lines: [], clientTotal: inr(1) })).toBeNull();
  });

  it("makes each line a part of the price", () => {
    const money = ({ totalAmount }: HotelProposalLineClientView) =>
      clientAmount(totalAmount.minor, totalAmount.currency);
    expect(priceParts([ROOMS, LAWN])).toEqual([
      {
        key: ROOMS.id,
        label: "Rooms, 3 nights",
        detail: "80 × ₹58,500",
        amount: money(ROOMS),
      },
      { key: LAWN.id, label: "The lawn", detail: undefined, amount: money(LAWN) },
    ]);
  });
});

describe("what a version changed", () => {
  it("has a row for each part that moved, and one for longer to decide", () => {
    expect(proposalChanges(SECOND, FIRST, NOW)).toEqual([
      { key: "Rooms", label: "Rooms", value: "₹2,92,500 less", detail: "80 instead of 85" },
      { key: "Food", label: "Food", value: "Added", detail: "Dinner" },
      { key: "Venues", label: "Venues", value: "Taken out", detail: "The lawn" },
      {
        key: "hold",
        label: "Time to decide",
        value: "Four more days",
        detail: "Until 9 January",
      },
    ]);
  });

  it("says nothing of what stayed, or of a day that is no later", () => {
    expect(proposalChanges({ ...FIRST, status: "shared" }, FIRST, NOW)).toEqual([]);
  });

  it("heads them with how much more or less the whole costs", () => {
    const cheaper = { ...SECOND, clientTotal: inr(FIRST.clientTotal.minor - 62_304_000) };
    expect(changesTitle(cheaper, FIRST)).toBe("₹6,23,040 less than version 1");
    expect(changesTitle(SECOND, FIRST)).toBe("What changed since version 1");
  });

  it("says on a replaced one what the version in its place does better", () => {
    const cheaper = { ...SECOND, clientTotal: inr(FIRST.clientTotal.minor - 62_304_000) };
    expect(replacedLine(FIRST, cheaper)).toBe(
      "It’s ₹6,23,040 less, and the price is held for four more days.",
    );
    expect(replacedLine(FIRST, SECOND)).toBe("The price is held for four more days.");
    expect(replacedLine(FIRST, { ...cheaper, status: "accepted" })).toBe(
      "It’s ₹6,23,040 less. We keep this one so you can look back at it.",
    );
    expect(replacedLine(FIRST, { ...SECOND, validUntil: null })).toBe(
      "We keep this one so you can look back at it.",
    );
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
      "We book it with the hotel on these terms. You pay the deposit, ₹10,00,000, by 15 January.",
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
    expect(labels(DEPOSIT)).toEqual(["Now", "By 15 January", "Then", "After that"]);
    expect(acceptRows(null, undefined, NOW)[0]?.detail).toBe("On these terms");
  });

  it("repeats what the client answered, and when", () => {
    const at = (status: typeof SHARED_PROPOSAL.status, decidedAt: string | null = null) =>
      answerLine({ ...SHARED_PROPOSAL, status, decidedAt }, NOW);
    expect(at("accepted", "2026-12-20T09:00:00.000Z")).toBe(
      "You said yes on 20 December. We’re booking it.",
    );
    expect(at("declined")).toBe("You said no.");
    expect(at("revision_requested")).toBe("You asked for changes. We’ll send a new version.");
    expect(at("shared")).toBeNull();
  });
});
