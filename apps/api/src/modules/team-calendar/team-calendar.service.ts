import { Injectable } from "@nestjs/common";
import { addDays, type CalendarEntry, type CalendarKind } from "@ampm/core";

import { isOnTeam, type CalendarAsk, type DaySpan } from "../../calendar/calendar-ask.js";
import { isoDay } from "../../db/stored-times.js";
import type { Principal } from "../../policy/principal.types.js";
import { AnswerDays } from "../approvals/answer-days.service.js";
import { VisitDays } from "../consultancy/visit-days.service.js";
import { FunctionDays } from "../functions/function-days.service.js";
import type { WeddingOnCalendar } from "../projects/wedding-lists.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ShiftDays } from "../roster/shift-days.service.js";
import { TaskDays } from "../tasks/task-days.service.js";
import { PaymentDays } from "../wedding-payments/payment-days.service.js";

/** What stands first among things of one hour: what happens, then what is due. */
const ORDER: readonly CalendarKind[] = [
  "wedding",
  "function",
  "shift",
  "visit",
  "payment",
  "answer",
  "task",
];

const byDayAndTime = (a: CalendarEntry, b: CalendarEntry): number =>
  a.day.localeCompare(b.day) ||
  (a.time ?? "").localeCompare(b.time ?? "") ||
  ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) ||
  a.title.localeCompare(b.title);

const namesOf = (weddings: readonly WeddingOnCalendar[]): CalendarAsk["weddings"] =>
  new Map(weddings.map(({ id, name }) => [id, { id, name }]));

/** A wedding's days among those asked about. */
function daysOf({ dateFrom, dateTo }: WeddingOnCalendar, { from, to }: DaySpan): string[] {
  const days: string[] = [];
  const last = isoDay(dateTo) < to ? isoDay(dateTo) : to;
  for (
    let day = isoDay(dateFrom) > from ? isoDay(dateFrom) : from;
    day <= last;
    day = addDays(day, 1)
  ) {
    days.push(day);
  }
  return days;
}

/**
 * What is on over some days (TW-02, D-341), of the weddings a person opens and of their own work. It reads no table:
 * each part comes from the module that owns it, by that module's own rules of who reads it, so nothing is here that
 * the person could not open where it belongs. A wedding on hold is not on it; one that is over keeps its days, and
 * nothing of it is due any more.
 */
@Injectable()
export class TeamCalendarReads {
  constructor(
    private readonly weddings: WeddingRecords,
    private readonly functions: FunctionDays,
    private readonly shifts: ShiftDays,
    private readonly visits: VisitDays,
    private readonly tasks: TaskDays,
    private readonly payments: PaymentDays,
    private readonly answers: AnswerDays,
  ) {}

  async between(principal: Principal, span: DaySpan): Promise<CalendarEntry[]> {
    const weddings = await this.weddings.onCalendar(principal);
    const every: CalendarAsk = { ...span, weddings: namesOf(weddings) };
    const inHand = namesOf(weddings.filter(({ status }) => status !== "closed"));
    const due: CalendarAsk = { ...span, weddings: inHand };
    const [functions, ...others] = await Promise.all([
      this.functions.on(principal, every),
      this.shifts.on(principal, every),
      this.visits.on(principal, every),
      this.tasks.on(principal, due),
      this.payments.on(principal, due),
      this.answers.on(principal, due),
    ]);
    const quiet = this.quietDays(principal, weddings, functions, span);
    return [...functions, ...quiet, ...others.flat()].sort(byDayAndTime);
  }

  /** The days of the weddings on which nobody has put a function yet: the day is taken all the same. */
  private quietDays(
    principal: Principal,
    weddings: readonly WeddingOnCalendar[],
    functions: readonly CalendarEntry[],
    span: DaySpan,
  ): CalendarEntry[] {
    const taken = new Set(functions.map(({ wedding, day }) => `${wedding?.id} ${day}`));
    return weddings.flatMap((row) => {
      const { id, name } = row;
      const isMine = isOnTeam(principal, id);
      return daysOf(row, span)
        .filter((day) => !taken.has(`${id} ${day}`))
        .map((day) => ({
          kind: "wedding" as const,
          id,
          day,
          time: null,
          title: name,
          isMine,
          wedding: { id, name },
        }));
    });
  }
}
