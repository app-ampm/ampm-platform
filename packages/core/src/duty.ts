import type { Shift, ShiftStatus } from "./schemas/roster";

/*
 * Who is on duty (TW-72, TW-76, D-421): when somebody may say that they are there, and who should be there and has not
 * said so. Worked out on the server, on a page and on a phone without a signal alike.
 */

const MINUTE_MS = 60_000;
/** How long before a shift and after it somebody may say that they came or went. */
const AROUND_MS = 3 * 60 * MINUTE_MS;
/** How long somebody may be on their way before the console says that they are missing. */
const GRACE_MS = 10 * MINUTE_MS;

/** What there is to say of a shift now: that they are here, that they go, or that they are back. */
export type DutyPress = "here" | "gone" | "back";

type Times = Pick<Shift, "status" | "startsAt" | "endsAt">;

/**
 * What whoever is on a shift can say of it now; null while it is too early, or long over.
 *
 * @example
 * dutyPress(shift, new Date()); // "here", three hours before it starts
 */
export function dutyPress({ status, startsAt, endsAt }: Times, now: Date): DutyPress | null {
  if (status === "cancelled") return null;
  if (status === "on_duty") return "gone";
  const at = now.getTime();
  const isAround = at >= Date.parse(startsAt) - AROUND_MS && at <= Date.parse(endsAt) + AROUND_MS;
  if (!isAround) return null;
  return status === "off_duty" ? "back" : "here";
}

/** Whether somebody should be there and nobody has said that they are. */
export function isMissing({ status, startsAt, endsAt }: Times, now: Date): boolean {
  if (status !== "planned" && status !== "confirmed") return false;
  const at = now.getTime();
  return at >= Date.parse(startsAt) + GRACE_MS && at < Date.parse(endsAt);
}

/** When somebody came and when they went, in whatever the caller writes a moment in. */
export interface DutyTimes<Moment> {
  readonly onDutyAt: Moment | null;
  readonly offDutyAt: Moment | null;
}

/**
 * The same once a shift is moved: back after they went, they came when they came first, and pressed by mistake, both go.
 *
 * @example
 * dutyTimesAfter({ onDutyAt: null, offDutyAt: null }, "on_duty", now); // { onDutyAt: now, offDutyAt: null }
 */
export function dutyTimesAfter<Moment>(
  { onDutyAt }: DutyTimes<Moment>,
  to: ShiftStatus,
  when: Moment,
): DutyTimes<Moment> {
  if (to === "off_duty") return { onDutyAt, offDutyAt: when };
  return { onDutyAt: to === "on_duty" ? (onDutyAt ?? when) : null, offDutyAt: null };
}
