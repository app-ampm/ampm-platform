import {
  addDays,
  countWord,
  cueChanges,
  cueOverlaps,
  formatShortDay,
  indiaClock,
  indiaDay,
  momentInFunction,
  type Cue,
  type CueChange,
  type CueStatus,
  type DayFunction,
  type FunctionRunOfShow,
  type SentCue,
} from "@ampm/core";

import {
  functionWhen,
  momentWords,
  type StandingLook,
} from "@/features/wedding-readiness/readiness.format";

/*
 * The words of a function's run of show (TW-73, D-407, D-408). Times are India's, as the functions' own are. No fetching.
 */

const MINUTE_MS = 60_000;

/** The function a page opens on: the one going on, or the next to come, or the last once all are over. */
export function openingFunction(
  functions: readonly FunctionRunOfShow[],
  now: Date,
): FunctionRunOfShow | undefined {
  const today = indiaDay(now);
  return (
    functions.find(({ isLive, function: fn }) => isLive && fn.functionDate >= addDays(today, -1)) ??
    functions.find(({ function: fn }) => fn.functionDate >= today) ??
    functions.at(-1)
  );
}

/** Over the sheet, on its photograph: "Sangeet, Lakeside Lawn", and the day it is on. */
export const functionTitle = (fn: DayFunction) => ({
  name: [fn.name, fn.venue].filter(Boolean).join(", "),
  when: functionWhen({ function: fn }),
});

/** How far a moment is from the day its time belongs to at this function, in minutes; none for one that is where it should be. */
function awayFrom({ startsAt }: Pick<SentCue, "startsAt">, fn: DayFunction): number {
  const belongs = momentInFunction(fn, indiaClock(startsAt)).getTime();
  // A clock says no seconds, so they put nothing on another day.
  return belongs / MINUTE_MS - Math.floor(Date.parse(startsAt) / MINUTE_MS);
}

/** The day of a moment, where its time alone would be read wrongly: neither the function's own nor the small hours after. */
export const strangeDay = (cue: SentCue, fn: DayFunction, now: Date): string | null =>
  awayFrom(cue, fn) === 0
    ? null
    : formatShortDay(indiaDay(new Date(cue.startsAt)), now, { day: "written" });

/** Who calls it, and the vendor it stands for: "Zoya, Bass Theory". */
export const whoseCue = ({ caller, vendor }: SentCue): string =>
  [caller?.name, vendor?.name].filter(Boolean).join(", ");

/** What stands under a moment's name: "Until 21:45". */
export const underCue = ({ endsAt }: Pick<SentCue, "endsAt">): string | null =>
  endsAt ? `Until ${indiaClock(endsAt)}` : null;

const CUE_LOOKS: Readonly<Record<Exclude<CueStatus, "pending">, StandingLook>> = {
  in_progress: { label: "On now", tone: "info", icon: "activity" },
  done: { label: "Done", tone: "success", icon: "check-circle" },
  skipped: { label: "Skipped", tone: "neutral", icon: "x" },
};

/** Where a moment is on the night, and when it was over; null while it is to come. */
export function cueLook({
  status,
  endedAt = null,
}: Pick<Cue, "status"> & Partial<Pick<Cue, "endedAt">>): StandingLook | null {
  if (status === "pending") return null;
  const look = CUE_LOOKS[status];
  return status === "done" && endedAt
    ? { ...look, label: `${look.label} ${indiaClock(endedAt)}` }
    : look;
}

/** What is new on the sheet since the crew's version, and which moments overlap. */
export function sheetNews({ cues, sent }: FunctionRunOfShow) {
  const sheet = cues ?? [];
  return {
    changes: sent ? cueChanges(sent.cues, sheet) : [],
    overlaps: cueOverlaps(sheet.filter(({ status }) => status !== "skipped")),
    /** The number the next version gets. */
    next: (sent?.version ?? 0) + 1,
    /** Whether there is something to send. */
    canSend: sheet.length > 0 && (!sent || cueChanges(sent.cues, sheet).length > 0),
  };
}

/** "Doors open now 18:30, was 18:45". */
export function changeLine(change: CueChange): string {
  const { kind, title } = change;
  if (kind === "moved") {
    // Moved by whole days, its time says nothing.
    if (indiaClock(change.now) === indiaClock(change.was)) return `${title} is on another day`;
    return `${title} now ${indiaClock(change.now)}, was ${indiaClock(change.was)}`;
  }
  const SAID = { added: "is new", gone: "is taken off", changed: "is changed" } as const;
  return `${title} ${SAID[kind]}`;
}

/** What the crew holds: "The crew has version 3, sent 12 February, 10:12." */
export function crewWords({ sent }: FunctionRunOfShow, now: Date): string {
  if (!sent) return "Nothing is sent to the crew yet.";
  return `The crew has version ${sent.version}, sent ${momentWords(sent.sentAt, now)}.`;
}

/** The same to somebody of the crew. */
export function yourVersion({ sent }: FunctionRunOfShow, now: Date): string {
  if (!sent) return "Nothing is sent yet. It shows here once it is.";
  const by = sent.sentBy ? ` by ${sent.sentBy}` : "";
  return `Version ${sent.version}, sent ${momentWords(sent.sentAt, now)}${by}.`;
}

/** What is asked before a version is sent. */
export function sendWords(entry: FunctionRunOfShow): string {
  const { changes, overlaps } = sheetNews(entry);
  const things = `${countWord(changes.length)} ${changes.length === 1 ? "thing is" : "things are"}`;
  const news =
    entry.sent && changes.length > 0
      ? `${things.charAt(0).toUpperCase()}${things.slice(1)} new since version ${entry.sent.version}. `
      : "";
  const pairs = overlaps.length === 1 ? "Two moments overlap. " : "Some moments overlap. ";
  return `${news}${overlaps.length > 0 ? pairs : ""}Everybody on the wedding who reads the run of show hears that there is a new one.`;
}

/** Moments left on another day by a function that moved: which day they are on, and how far to move all of them along. */
export function leftBehind({ function: fn, cues }: FunctionRunOfShow) {
  const coming = (cues ?? []).filter(({ status }) => status === "pending");
  const [first] = coming;
  const minutes = first ? awayFrom(first, fn) : 0;
  if (!first || minutes === 0) return null;
  if (coming.some((cue) => awayFrom(cue, fn) !== minutes)) return null;
  return { day: indiaDay(new Date(first.startsAt)), minutes };
}
