import {
  clientAmount,
  countWord,
  formatAmount,
  formatDayRange,
  formatNearDay,
  hasDayPassed,
  type BookingMilestoneClientView,
  type BookingMilestoneType,
  type HotelEnquiryClientView,
} from "@ampm/core";
import type { BookingStep, StepState } from "@ampm/ui";

import { isSettled } from "./enquiry.format";

interface StepWords {
  readonly label: string;
  readonly detail: string;
  readonly who: "client" | "ampm" | "hotel";
}

/** The steps of a booking as the family reads them (ABooking): what each is, and whose it is to do. */
const STEP: Readonly<Record<BookingMilestoneType, StepWords>> = {
  hold_placed: {
    label: "Rooms and venues held",
    detail: "The hotel keeps them for you.",
    who: "ampm",
  },
  contract_sent: { label: "Contract ready", detail: "We send it to you to read.", who: "ampm" },
  contract_signed: {
    label: "Contract signed",
    detail: "Read it, sign it and send it back.",
    who: "client",
  },
  advance_paid: { label: "Deposit paid", detail: "The first part of the price.", who: "client" },
  confirmed: { label: "Booking confirmed", detail: "The hotel confirms in writing.", who: "hotel" },
  rooming_list_due: { label: "Room list sent", detail: "Tell us who sleeps where.", who: "client" },
  balance_due: { label: "Balance paid", detail: "What is left of the price.", who: "client" },
};

const WHO: Readonly<Record<StepWords["who"], string>> = {
  client: "Yours to do",
  ampm: "We do this",
  hotel: "The hotel does this",
};

/** What the family does about each of its own steps: the heading of the page's ivory card, and a sentence. */
const TO_DO: Readonly<Partial<Record<BookingMilestoneType, Pick<StepWords, "label" | "detail">>>> =
  {
    contract_signed: {
      label: "Sign the contract",
      detail: "It’s on the terms you said yes to. Ask us about anything in it before you sign.",
    },
    advance_paid: {
      label: "Pay the deposit",
      detail: "Ask us how to pay it, or tell us once you have.",
    },
    rooming_list_due: {
      label: "Send the room list",
      detail: "Tell us who sleeps in which of your rooms.",
    },
    balance_due: {
      label: "Pay the balance",
      detail: "Ask us how to pay it, or tell us once you have.",
    },
  };

type Step = Pick<
  BookingMilestoneClientView,
  "id" | "milestoneType" | "status" | "dueAt" | "completedAt" | "amount"
>;

/** A day staff pick in a form, read as written: "22 January". */
const byDay = (iso: string, now: Date): string => formatNearDay(iso, now, { day: "written" });

const isOpen = ({ status }: Step): boolean => status === "pending" || status === "overdue";

/** The booking's steps still in it, in the order AMPM set: a cancelled one is no step any more. */
const kept = (steps: readonly Step[]): readonly Step[] =>
  steps.filter(({ status }) => status !== "cancelled");

const amountOf = ({ amount }: Step): string | null =>
  amount ? formatAmount(clientAmount(amount.minor, amount.currency)) : null;

function dayOf({ status, dueAt, completedAt }: Step, now: Date): string | undefined {
  if (status === "done") {
    const day = completedAt ?? dueAt;
    return day ? formatNearDay(day, now) : undefined;
  }
  return dueAt ? `By ${byDay(dueAt, now)}` : undefined;
}

function whoOf({ milestoneType, status }: Step): string {
  if (status === "done") return "Done";
  const who = WHO[STEP[milestoneType].who];
  return status === "overdue" ? `${who}. The day has passed` : who;
}

/** How long two steps lie apart before the page says that nothing happens in between. */
const QUIET_DAYS = 60;
const DAY_MS = 86_400_000;

const monthOf = (iso: string): string => byDay(iso, new Date(iso)).replace(/^\d+ /, "");

/** "Nothing for you to do from February to October.", between two open steps that lie months apart. */
function quietAfter(step: Step, next: Step | undefined): string | undefined {
  if (!next || !isOpen(next) || !step.dueAt || !next.dueAt) return undefined;
  const days = (Date.parse(next.dueAt) - Date.parse(step.dueAt)) / DAY_MS;
  if (days < QUIET_DAYS) return undefined;
  return `Nothing for you to do from ${monthOf(step.dueAt)} to ${monthOf(next.dueAt)}.`;
}

/**
 * The booking, step by step: done ones done, the first open one next, and one whose day has passed marked as well
 * whatever comes before it.
 *
 * @example
 * bookingSteps(milestones, now)[2]; // { label: "Contract signed", state: "current", day: "By 22 January", … }
 */
export function bookingSteps(milestones: readonly Step[], now: Date): readonly BookingStep[] {
  const steps = kept(milestones);
  const next = steps.findIndex(isOpen);
  return steps.map((step, index) => {
    const { label, detail, who } = STEP[step.milestoneType];
    const isNow = index === next || step.status === "overdue";
    const open: StepState = isNow ? "current" : "upcoming";
    const amount = amountOf(step);
    return {
      key: step.id,
      label,
      detail: amount ? `${amount}. ${detail}` : detail,
      state: step.status === "done" ? "done" : open,
      day: dayOf(step, now),
      who: whoOf(step),
      isYours: who === "client",
      quietAfter: quietAfter(step, steps[index + 1]),
    };
  });
}

/** One of the family's own steps that is still to do. */
export interface ToDo {
  readonly key: string;
  readonly title: string;
  readonly detail: string;
  /** "By 22 January". */
  readonly day: string | undefined;
  readonly isLate: boolean;
}

/**
 * What the family still has to do, the soonest first in AMPM's order.
 *
 * @example
 * leftToDo(milestones, now)[0]?.title; // "Sign the contract"
 */
export function leftToDo(milestones: readonly Step[], now: Date): readonly ToDo[] {
  return milestones.filter(isOpen).flatMap((step) => {
    const words = TO_DO[step.milestoneType];
    if (!words) return [];
    const amount = amountOf(step);
    return [
      {
        key: step.id,
        title: words.label,
        detail: amount ? `${amount}. ${words.detail}` : words.detail,
        day: dayOf(step, now),
        isLate: step.status === "overdue",
      },
    ];
  });
}

/** What heads them on a booked hotel's page: "Two things left", "One thing left". */
export function leftTitle(count: number): string {
  const word = countWord(count);
  return `${word.charAt(0).toUpperCase()}${word.slice(1)} ${count === 1 ? "thing" : "things"} left`;
}

/** Where the steps lead: "19 November, your first night"; nothing once that day has come. */
export function firstNight(dateFrom: string, now: Date): string | null {
  return hasDayPassed(dateFrom, now) ? null : `${formatNearDay(dateFrom, now)}, your first night`;
}

type Enquiry = Pick<HotelEnquiryClientView, "id" | "status" | "dateFrom" | "dateTo">;

/** The other hotels still being asked for the same nights, once this one is on its way to being booked. */
export function stillAsking<Other extends Enquiry>(
  enquiry: Enquiry,
  enquiries: readonly Other[],
): readonly Other[] {
  return enquiries.filter(
    (other) =>
      other.id !== enquiry.id &&
      other.status !== "draft" &&
      !isSettled(other) &&
      other.dateFrom <= enquiry.dateTo &&
      other.dateTo >= enquiry.dateFrom,
  );
}

/**
 * Under the hotel's name once the family has said yes.
 *
 * @example
 * bookingLine(enquiry, { who: "You", decidedAt }, now); // "You said yes on 8 January. We’re booking it for 19 to 21 November 2027."
 */
export function bookingLine(
  { dateFrom, dateTo }: Pick<HotelEnquiryClientView, "dateFrom" | "dateTo">,
  { who, decidedAt }: { readonly who: string; readonly decidedAt: string | null | undefined },
  now: Date,
): string {
  const on = decidedAt ? ` on ${formatNearDay(decidedAt, now)}` : "";
  return `${who} said yes${on}. We’re booking it for ${formatDayRange(dateFrom, dateTo)}.`;
}
