import {
  dayOfWeek,
  dutyPress,
  indiaClock,
  isMissing,
  ON_SITE_ROLE_WORDS,
  shiftDay,
  type DayFunction,
  type DutyPress,
  type Shift,
  type ShiftStatus,
} from "@ampm/core";

import { isStanding, shiftTimes } from "./roster.format";

/* Who is on duty, in words (TW-72, TW-76, D-421). Times are India's. No fetching. */

/** What somebody says of themselves, and what whoever runs the roster says of them. */
export const DUTY_LABELS: Readonly<Record<"mine" | "theirs", Readonly<Record<DutyPress, string>>>> =
  {
    mine: { here: "I’m here", gone: "I’m done", back: "I’m back" },
    theirs: { here: "Here", gone: "Gone", back: "Back" },
  };

/** Where each press takes a shift. */
export const DUTY_TO = {
  here: "on_duty",
  gone: "off_duty",
  back: "on_duty",
} as const satisfies Readonly<Record<DutyPress, ShiftStatus>>;

const at = (iso: string): number => Date.parse(iso);

/**
 * The one of somebody's shifts that matters now: the one they are on, or can say something of, or the next to come.
 *
 * @example
 * shiftNow(own, new Date())?.role; // "function_lead"
 */
export function shiftNow(shifts: readonly Shift[], now: Date): Shift | undefined {
  const standing = shifts.filter(isStanding);
  const isOver = ({ status, endsAt }: Shift): boolean =>
    status === "off_duty" || at(endsAt) <= now.getTime();
  return (
    standing.find(({ status }) => status === "on_duty") ??
    standing.find((shift) => !isOver(shift)) ??
    standing.filter((shift) => dutyPress(shift, now) !== null).at(-1)
  );
}

/** The heading over somebody's own shift: "You’re on from 16:00 to 01:00", "You’re here since 15:52". */
export function dutyTitle(shift: Shift): string {
  const { status, onDutyAt, offDutyAt } = shift;
  if (status === "on_duty" && onDutyAt) return `You’re here since ${indiaClock(onDutyAt)}`;
  if (status === "off_duty" && offDutyAt) return `You went at ${indiaClock(offDutyAt)}`;
  return `You’re on from ${shiftTimes(shift)}`;
}

/**
 * Under it: the day where it isn't today, until when, where and what for.
 *
 * @example
 * dutyDetail(shift, functions, new Date()); // "Until 01:00. Sangeet, Lakeside Lawn. Function lead"
 */
export function dutyDetail(shift: Shift, functions: readonly DayFunction[], now: Date): string {
  const { startsAt, endsAt, status, functionId, role } = shift;
  const day = shiftDay(startsAt);
  const fn = functions.find(({ id }) => id === functionId);
  const said = [
    day === shiftDay(now.toISOString()) ? null : dayOfWeek(day),
    status === "on_duty" ? `Until ${indiaClock(endsAt)}` : null,
    fn ? [fn.name, fn.venue].filter(Boolean).join(", ") : null,
    ON_SITE_ROLE_WORDS[role],
  ];
  return said.filter(Boolean).join(". ");
}

export interface DutyLine {
  readonly shift: Shift;
  /** Where they stand: "Here since 15:52". */
  readonly standing: string;
  /** They should be there and nobody has said that they are. */
  readonly isMissing: boolean;
}

const HOUR_MS = 60 * 60_000;

function standingOf({ status, startsAt, endsAt, onDutyAt }: Shift, isGone: boolean): string {
  if (status === "on_duty") return `Here since ${indiaClock(onDutyAt ?? startsAt)}`;
  if (isGone) return `Should be here since ${indiaClock(startsAt)}`;
  return `Comes at ${indiaClock(startsAt)}, until ${indiaClock(endsAt)}`;
}

/**
 * Everybody on duty now, or due within the hour: who is missing first, then who is here, then who comes next.
 *
 * @example
 * dutyLines(roster.shifts, new Date())[0]?.standing; // "Should be here since 16:00"
 */
export function dutyLines(shifts: readonly Shift[], now: Date): DutyLine[] {
  const soon = now.getTime() + HOUR_MS;
  const isShown = ({ status, startsAt, endsAt }: Shift): boolean =>
    status === "on_duty" ||
    ((status === "planned" || status === "confirmed") &&
      at(startsAt) <= soon &&
      at(endsAt) > now.getTime());
  const rank = ({ shift, isMissing: isGone }: DutyLine): number => {
    if (isGone) return 0;
    return shift.status === "on_duty" ? 1 : 2;
  };
  return shifts
    .filter(isShown)
    .map((shift) => {
      const isGone = isMissing(shift, now);
      return { shift, standing: standingOf(shift, isGone), isMissing: isGone };
    })
    .sort((a, b) => rank(a) - rank(b) || a.shift.startsAt.localeCompare(b.shift.startsAt));
}

/** "4 here, 1 missing"; undefined while nobody is due. */
export function dutyCount(lines: readonly DutyLine[]): string | undefined {
  const here = lines.filter(({ shift }) => shift.status === "on_duty").length;
  const missing = lines.filter((line) => line.isMissing).length;
  const said = [here > 0 && `${here} here`, missing > 0 && `${missing} missing`].filter(Boolean);
  return said.length > 0 ? said.join(", ") : undefined;
}
