import type { KeptChange } from "@ampm/api-client";
import {
  addDays,
  formatDay,
  indiaClock,
  indiaDay,
  type PhoneChange,
  type PhoneChangeOf,
} from "@ampm/core";
import type { FactListItem } from "@ampm/ui";

/* What somebody did on their phone, in the words of the page they did it on (D-413). */

/** What a change is of, for one whose own name the phone doesn't know. */
const A_RECORD: Readonly<Record<PhoneChange["kind"], string>> = {
  check_mark: "A check",
  cue_move: "A moment of the run of show",
  cues_shift: "The times of the run of show",
  shift_move: "A shift",
  incident_report: "An incident",
  incident_note: "An incident",
  incident_move: "An incident",
  incident_give: "An incident",
  task_move: "A task",
  arrival_mark: "An arrival",
  guests_in: "Guests at a function",
};

/** What a change is of, where its own name isn't known: "A check". */
export const recordName = (kind: PhoneChange["kind"]): string => A_RECORD[kind];

const CHECK: Readonly<Record<PhoneChangeOf<"check_mark">["body"]["status"], string>> = {
  done: "Marked done",
  blocked: "Marked stuck",
  pending: "Opened again",
  not_applicable: "Marked as not needed",
};

const CUE: Readonly<Record<PhoneChangeOf<"cue_move">["body"]["status"], string>> = {
  in_progress: "Started",
  done: "Finished",
  skipped: "Skipped",
  pending: "Put back",
};

const SHIFT: Readonly<Record<PhoneChangeOf<"shift_move">["body"]["status"], string>> = {
  on_duty: "Here",
  off_duty: "Gone",
  confirmed: "Not here yet",
  planned: "Put back",
  cancelled: "Taken off",
};

const INCIDENT: Readonly<Record<PhoneChangeOf<"incident_move">["body"]["status"], string>> = {
  in_progress: "Marked as being seen to",
  escalated: "Taken up",
  resolved: "Marked fixed",
  open: "Opened again",
  assigned: "Opened again",
  closed: "Closed",
};

const TASK: Readonly<Record<PhoneChangeOf<"task_move">["body"]["status"], string>> = {
  not_started: "Opened again",
  in_progress: "Started",
  blocked: "Marked stuck",
  completed: "Marked done",
  cancelled: "Cancelled",
};

const shiftWords = (minutes: number): string => {
  const by = Math.abs(minutes) === 1 ? "a minute" : `${Math.abs(minutes)} minutes`;
  return minutes > 0 ? `Moved ${by} later` : `Moved ${by} earlier`;
};

const doorWords = ({ guestIds: { length }, isIn }: PhoneChangeOf<"guests_in">["body"]): string => {
  const who = length === 1 ? "One guest" : `${length} guests`;
  return isIn ? `${who} checked in` : `${who} not in after all`;
};

/** What was done, as the page it was done on says it: "Marked done". */
export function whatWasDone(change: PhoneChange): string {
  switch (change.kind) {
    case "check_mark":
      return CHECK[change.body.status];
    case "cue_move":
      return CUE[change.body.status];
    case "cues_shift":
      return shiftWords(change.body.minutes);
    case "shift_move":
      return SHIFT[change.body.status];
    case "incident_report":
      return "Reported";
    case "incident_note":
      return "Written about";
    case "incident_move":
      return INCIDENT[change.body.status];
    case "incident_give":
      return "Given to somebody";
    case "task_move":
      return TASK[change.body.status];
    case "arrival_mark":
      return change.body.isHere ? "Marked as here" : "Marked as not here yet";
    case "guests_in":
      return doorWords(change.body);
  }
}

/**
 * When something was, as short as it can be said: the time of a moment today, with the day before it for any other. In
 * India's time whatever the phone's, since it stands beside the moments and the functions of a wedding, which are.
 *
 * @example
 * sinceWords("2027-02-13T08:35:00.000Z", now); // "14:05", or "Yesterday, 14:05"
 */
export function sinceWords(iso: string, now: Date): string {
  const [day, today] = [indiaDay(new Date(iso)), indiaDay(now)];
  if (day === today) return indiaClock(iso);
  return `${day === addDays(today, -1) ? "Yesterday" : formatDay(day)}, ${indiaClock(iso)}`;
}

/** One change as a line: when, of what, what was done, and AMPM's words where it wasn't taken. */
export function changeLine(kept: KeptChange, now: Date, message?: string): FactListItem {
  const { id, change, name, wedding, photo } = kept;
  if (photo) {
    const done = ["A photo", wedding].filter(Boolean).join(", ");
    return {
      key: id,
      label: sinceWords(photo.takenAt, now),
      title: name ?? recordName("incident_note"),
      detail: message ? `${done}. ${message}` : done,
    };
  }
  if (change === null) {
    const title = name ?? "Something this version of the app can’t show";
    return { key: id, label: "Earlier", title, detail: message };
  }
  const done = [whatWasDone(change), wedding].filter(Boolean).join(", ");
  return {
    key: id,
    label: sinceWords(change.happenedAt, now),
    title: name ?? recordName(change.kind),
    detail: message ? `${done}. ${message}` : done,
  };
}
