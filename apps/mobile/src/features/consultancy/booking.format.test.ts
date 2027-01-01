import type { BookingMilestoneClientView, BookingMilestoneType } from "@ampm/core";

import {
  bookingLine,
  bookingSteps,
  firstNight,
  leftTitle,
  leftToDo,
  stillAsking,
} from "./booking.format";
import { DEPOSIT, ENQUIRY } from "./consultancy.fixtures";

const NOW = new Date("2027-01-10T06:30:00.000Z");

const step = (
  milestoneType: BookingMilestoneType,
  over: Partial<BookingMilestoneClientView> = {},
): BookingMilestoneClientView => {
  const { amount: _amount, ...rest } = DEPOSIT;
  return { ...rest, id: milestoneType, milestoneType, status: "pending", dueAt: null, ...over };
};

const HELD = step("hold_placed", { status: "done", completedAt: "2027-01-09T09:00:00.000Z" });
const CONTRACT = step("contract_signed", { dueAt: "2027-01-22T00:00:00.000Z" });
const CONFIRMED = step("confirmed", { dueAt: "2027-02-05T00:00:00.000Z" });
const ROOMS = step("rooming_list_due", { dueAt: "2027-10-15T00:00:00.000Z" });

describe("the booking, step by step", () => {
  it("says what each step is, whose it is, and by when", () => {
    const steps = bookingSteps([HELD, CONTRACT, CONFIRMED, ROOMS], NOW);
    expect(steps.map(({ label, state, day, who }) => [label, state, day, who])).toEqual([
      ["Rooms and venues held", "done", "9 January", "Done"],
      ["Contract signed", "current", "By 22 January", "Yours to do"],
      ["Booking confirmed", "upcoming", "By 5 February", "The hotel does this"],
      ["Room list sent", "upcoming", "By 15 October", "Yours to do"],
    ]);
  });

  it("says when nothing is asked for months", () => {
    const [, , confirmed, rooms] = bookingSteps([HELD, CONTRACT, CONFIRMED, ROOMS], NOW);
    expect(confirmed?.quietAfter).toBe("Nothing for you to do from February to October.");
    expect(rooms?.quietAfter).toBeUndefined();
  });

  it("marks a step whose day has passed, and leaves out one that was called off", () => {
    const late = { ...CONFIRMED, status: "overdue" as const };
    const off = step("advance_paid", { status: "cancelled" });
    const steps = bookingSteps([HELD, CONTRACT, off, late], NOW);
    expect(steps.map(({ state }) => state)).toEqual(["done", "current", "current"]);
    expect(steps[2]?.who).toBe("The hotel does this. The day has passed");
  });

  it("names an amount only where the API sends one (W-14)", () => {
    const [withAmount] = bookingSteps([{ ...DEPOSIT, status: "pending" }], NOW);
    expect(withAmount?.detail).toBe("₹10,00,000. The first part of the price.");
    const [without] = bookingSteps([step("advance_paid")], NOW);
    expect(without?.detail).toBe("The first part of the price.");
  });
});

describe("what is left for the family", () => {
  it("is only their own open steps, in order", () => {
    const left = leftToDo([HELD, CONTRACT, CONFIRMED, { ...ROOMS, status: "overdue" }], NOW);
    expect(left.map(({ title, day, isLate }) => [title, day, isLate])).toEqual([
      ["Sign the contract", "By 22 January", false],
      ["Send the room list", "By 15 October", true],
    ]);
  });

  it("is counted in words", () => {
    expect(leftTitle(1)).toBe("One thing left");
    expect(leftTitle(2)).toBe("Two things left");
  });
});

describe("the words around a booking", () => {
  it("leads to the first night until it has come", () => {
    expect(firstNight("2027-02-12", NOW)).toBe("12 February, your first night");
    expect(firstNight("2027-01-02", NOW)).toBeNull();
  });

  it("says who said yes, when, and for which nights", () => {
    const yes = { who: "Kabir", decidedAt: "2027-01-08T09:00:00.000Z" };
    expect(bookingLine(ENQUIRY, yes, NOW)).toBe(
      "Kabir said yes on 8 January. We’re booking it for 12 to 14 February 2027.",
    );
    expect(bookingLine(ENQUIRY, { who: "You", decidedAt: null }, NOW)).toBe(
      "You said yes. We’re booking it for 12 to 14 February 2027.",
    );
  });

  it("finds the other hotels still being asked for the same nights", () => {
    const other = { ...ENQUIRY, id: "other", status: "awaiting_hotel" as const };
    const ids = stillAsking(ENQUIRY, [
      ENQUIRY,
      other,
      { ...other, id: "draft", status: "draft" as const },
      { ...other, id: "closed", status: "closed" as const },
      { ...other, id: "later", dateFrom: "2027-03-01", dateTo: "2027-03-03" },
    ]).map(({ id }) => id);
    expect(ids).toEqual(["other"]);
  });
});
