import { dutyTimesAfter } from "../duty";
import { cuesToShift } from "../live-sheet";
import { isExcepted, readinessOf } from "../readiness";
import { cueTimesAfter } from "../run-of-show";
import type { JourneysChanged, WeddingTravel } from "../schemas/travel";
import type { PhoneChange, PhoneChangeOf } from "../schemas/phone-changes";
import type { Shift } from "../schemas/roster";
import type { Cue, WeddingRunOfShow } from "../schemas/run-of-show";
import type { FunctionChecks, ReadinessCheck, WeddingReadiness } from "../schemas/readiness";
import type { TaskSummary } from "../schemas/tasks";

/*
 * What a page shows while a change waits for a signal (D-413): what AMPM answered last, with the change made on it. Each
 * of these holds a change to where the record stood when it was made, as the server does, so that a page never shows a
 * change that won't be taken.
 */

const HOLDS_NOTHING_UP = ["done", "not_applicable"] as const;
const isOver = (status: string): boolean => HOLDS_NOTHING_UP.some((over) => over === status);

function markedCheck(
  check: ReadinessCheck,
  { seen, happenedAt, body }: PhoneChangeOf<"check_mark">,
  by: string,
): ReadinessCheck {
  if (check.status !== seen) return check;
  const isDone = body.status === "done";
  return {
    ...check,
    ...body,
    ...{ doneBy: isDone ? by : null, doneAt: isDone ? happenedAt : null, doneWith: null },
    exception: isOver(body.status) ? null : check.exception,
  };
}

/** Once a function is live its checks move it no more. */
function readinessAfter({ readiness }: FunctionChecks, checks: readonly ReadinessCheck[]) {
  if (readiness === "live" || readiness === "completed") return readiness;
  const now = new Date();
  return readinessOf(
    checks.map(({ status, isRequired, exception }) => ({
      ...{ status, isRequired },
      isExcepted: isExcepted(exception, now),
    })),
  );
}

/**
 * A wedding's checks with one of them marked, and its function as ready as that makes it.
 *
 * @example
 * queryClient.setQueryData(key, (old) => old && withCheckMarked(old, change, me.principal.name));
 */
export function withCheckMarked(
  readiness: WeddingReadiness,
  change: PhoneChangeOf<"check_mark">,
  by: string,
): WeddingReadiness {
  const functions = readiness.functions.map((part) => {
    if (!part.checks?.some(({ id }) => id === change.recordId)) return part;
    const checks = part.checks.map((check) =>
      check.id === change.recordId ? markedCheck(check, change, by) : check,
    );
    return { ...part, checks, readiness: readinessAfter(part, checks) };
  });
  return { ...readiness, functions };
}

function movedCue(cue: Cue, { recordId, seen, happenedAt, body }: PhoneChangeOf<"cue_move">): Cue {
  if (cue.id !== recordId || cue.status !== seen) return cue;
  const { status, skipReason } = body;
  const reason = status === "skipped" ? skipReason : null;
  return { ...cue, ...cueTimesAfter(cue, status, happenedAt), status, skipReason: reason };
}

/** A wedding's run of show with one cue started, over, skipped or back to come. */
export const withCueMoved = (
  sheets: WeddingRunOfShow,
  change: PhoneChangeOf<"cue_move">,
): WeddingRunOfShow => ({
  ...sheets,
  functions: sheets.functions.map((sheet) => ({
    ...sheet,
    cues: sheet.cues?.map((cue) => movedCue(cue, change)) ?? null,
  })),
});

const MINUTE_MS = 60_000;
const movedBy = (iso: string, minutes: number): string =>
  new Date(Date.parse(iso) + minutes * MINUTE_MS).toISOString();

/** A wedding's run of show with the times of one function moved, from the cue on that began when it was seen to. */
export function withCuesShifted(
  sheets: WeddingRunOfShow,
  { recordId, seen, body: { functionId, minutes } }: PhoneChangeOf<"cues_shift">,
): WeddingRunOfShow {
  const functions = sheets.functions.map((sheet) => {
    const from = sheet.cues?.find(({ id }) => id === recordId);
    const isAsSeen = from !== undefined && Date.parse(from.startsAt) === Date.parse(seen);
    if (sheet.function.id !== functionId || !sheet.cues || !isAsSeen) return sheet;
    const moving = new Set(cuesToShift(sheet.cues, { fromCueId: recordId }).map(({ id }) => id));
    const cues = sheet.cues.map((cue) =>
      moving.has(cue.id)
        ? {
            ...cue,
            startsAt: movedBy(cue.startsAt, minutes),
            endsAt: cue.endsAt && movedBy(cue.endsAt, minutes),
          }
        : cue,
    );
    return { ...sheet, cues };
  });
  return { ...sheets, functions };
}

/** A wedding's roster, or what is on today, with somebody on duty, gone, or back. */
export const withShiftMoved = <Shown extends { readonly shifts: readonly Shift[] }>(
  shown: Shown,
  { recordId, seen, happenedAt, body: { status } }: PhoneChangeOf<"shift_move">,
): Shown & { shifts: Shift[] } => ({
  ...shown,
  shifts: shown.shifts.map((shift) =>
    shift.id === recordId && shift.status === seen
      ? { ...shift, ...dutyTimesAfter(shift, status, happenedAt), status }
      : shift,
  ),
});

const isClosed = (status: TaskSummary["status"]): boolean =>
  status === "completed" || status === "cancelled";

/** Which task was moved, from what it was, and when. */
export type TaskMoved = Pick<
  PhoneChangeOf<"task_move">,
  "recordId" | "seen" | "happenedAt" | "body"
>;

/** A task that was moved, in full or as a list shows it; any other as it was. */
export function withTaskMoved<
  Task extends Pick<TaskSummary, "id" | "status" | "blockedReason" | "closedAt">,
>(task: Task, { recordId, seen, happenedAt, body }: TaskMoved): Task {
  if (task.id !== recordId || task.status !== seen) return task;
  const { status, blockedReason = null } = body;
  return { ...task, status, blockedReason, closedAt: isClosed(status) ? happenedAt : null };
}

/** Journeys with one marked as here, or not here after all. Marked twice, the first time stands. */
export function withArrivalMarked<Travel extends WeddingTravel | JourneysChanged>(
  travel: Travel,
  { recordId, happenedAt, body }: PhoneChangeOf<"arrival_mark">,
): Travel {
  const journeys = travel.journeys.map((journey) => {
    const isAsMarked = (journey.arrivedAt !== null) === body.isHere;
    if (journey.id !== recordId || isAsMarked) return journey;
    return { ...journey, arrivedAt: body.isHere ? happenedAt : null };
  });
  return { ...travel, journeys };
}

/** Whether a change is one of these kinds, for a list that takes some of them. */
export const isKind = <Kind extends PhoneChange["kind"]>(
  change: PhoneChange,
  ...kinds: readonly Kind[]
): change is PhoneChangeOf<Kind> => kinds.some((kind) => kind === change.kind);
