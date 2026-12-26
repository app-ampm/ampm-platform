import { z } from "zod";

import { journeyArrivedRequest } from "./arrivals";
import { checkingIn } from "./check-ins";
import { isoDateTime, uuid } from "./common";
import {
  incidentGiving,
  incidentHolder,
  incidentMoving,
  incidentReport,
  incidentStatus,
  incidentWriting,
} from "./incidents";
import { checkMarking, checkStatus } from "./readiness";
import { shiftMoving, shiftStatus } from "./roster";
import { cueMoving, cueShifting, cueStatus } from "./run-of-show";
import { taskMoveRequest, taskStatus } from "./tasks";

/*
 * What somebody does on their phone on a wedding's day, as the phone keeps it until AMPM has taken it (AC-33.2, AC-33.3,
 * D-413): each change once, in the order they were made, with the time it was made at and where the record stood then.
 */

/** As many changes as are sent at once. More wait for the next time. */
export const PHONE_CHANGES_AT_ONCE = 20;

const made = {
  /** Given by the phone, so that the same change sent twice is one. What it creates has the same id. */
  id: uuid,
  projectId: uuid,
  /** On the phone's own clock. */
  happenedAt: isoDateTime,
};

/** A change of a record that is there, with where it stood on the screen it was changed on. */
const ofRecord = <Kind extends string, Seen extends z.ZodType, Body extends z.ZodType>(
  kind: Kind,
  seen: Seen,
  body: Body,
) => z.object({ ...made, kind: z.literal(kind), recordId: uuid, seen, body }).strict();

const addition = <Kind extends string, Body extends z.ZodType>(kind: Kind, body: Body) =>
  z.object({ ...made, kind: z.literal(kind), body }).strict();

export const checkMarked = ofRecord("check_mark", checkStatus, checkMarking);
export const cueMoved = ofRecord("cue_move", cueStatus, cueMoving);
/** The times of a function's sheet moved on or back, from one cue on; `seen` is when that one began on the screen. */
export const cuesShifted = ofRecord("cues_shift", isoDateTime, cueShifting);
/** Somebody on duty, gone, or back. */
export const shiftMoved = ofRecord("shift_move", shiftStatus, shiftMoving);
export const incidentReported = addition("incident_report", incidentReport);
export const incidentWritten = addition("incident_note", incidentWriting)
  .extend({ recordId: uuid })
  .strict();
export const incidentMoved = ofRecord("incident_move", incidentStatus, incidentMoving);
/** Who had it: nobody, or somebody by name. */
export const incidentGiven = ofRecord("incident_give", incidentHolder.nullable(), incidentGiving);
export const taskMoved = ofRecord("task_move", taskStatus, taskMoveRequest);
/** An arrival is marked as it is or is not, whoever else pressed the same: there is nothing to have seen. */
export const arrivalMarked = addition("arrival_mark", journeyArrivedRequest)
  .extend({ recordId: uuid })
  .strict();

/** Guests in at a function, or not after all: the record is the function (D-422). Nothing to have seen, as with an arrival. */
export const guestsIn = addition("guests_in", checkingIn).extend({ recordId: uuid }).strict();

export const phoneChange = z.discriminatedUnion("kind", [
  checkMarked,
  cueMoved,
  cuesShifted,
  shiftMoved,
  incidentReported,
  incidentWritten,
  incidentMoved,
  incidentGiven,
  taskMoved,
  arrivalMarked,
  guestsIn,
]);
export type PhoneChange = z.infer<typeof phoneChange>;
export const phoneChangeKind = z.enum([
  ...["check_mark", "cue_move", "cues_shift", "incident_report", "incident_note"],
  ...["incident_move", "incident_give", "shift_move", "task_move", "arrival_mark"],
  "guests_in",
] as const satisfies readonly PhoneChange["kind"][]);
export type PhoneChangeKind = PhoneChange["kind"];
/** One kind of change: `PhoneChangeOf<"cue_move">`. */
export type PhoneChangeOf<Kind extends PhoneChangeKind> = Extract<
  PhoneChange,
  { readonly kind: Kind }
>;

type Unmade<Change> = Change extends PhoneChange ? Omit<Change, "id" | "happenedAt"> : never;
/** A change as a page makes it, before the phone gives it its id and its time. */
export type NewPhoneChange = Unmade<PhoneChange>;

/**
 * The record a change is of: what it reports, for an incident nobody knew of before.
 *
 * @example
 * recordOf(change); // the id of the check, the cue, the incident, the task or the journey
 */
export const recordOf = (change: PhoneChange): string =>
  "recordId" in change ? change.recordId : change.id;

/**
 * Changes in the order they were made. Each is read by itself, so that one an older app wrote in a way that is no longer
 * read doesn't hold up the others.
 */
export const phoneChangesRequest = z
  .object({
    /** What the phone's clock says now, which puts the times it kept right. */
    sentAt: isoDateTime,
    /** Whose list it is. AMPM takes nothing of one that comes with somebody else's sign-in. */
    madeBy: uuid,
    changes: z
      .array(z.looseObject({ id: uuid }))
      .min(1)
      .max(PHONE_CHANGES_AT_ONCE),
  })
  .strict();
export type PhoneChangesRequest = z.infer<typeof phoneChangesRequest>;

/** What became of one: these three are final, however often it is sent. */
export const phoneChangeOutcome = z.enum(["applied", "clashed", "refused"]);
export type PhoneChangeOutcome = z.infer<typeof phoneChangeOutcome>;

export const phoneChangeAnswer = z.object({
  id: uuid,
  /** `later`: nothing was decided, and the phone sends it again. */
  outcome: z.enum([...phoneChangeOutcome.options, "later"]),
  /** Why it was not taken, for whoever made it. */
  message: z.string().nullable(),
});
export type PhoneChangeAnswer = z.infer<typeof phoneChangeAnswer>;

/** One for each that was sent, in the same order. */
export const phoneChangesAnswer = z.object({ answers: z.array(phoneChangeAnswer) });
export type PhoneChangesAnswer = z.infer<typeof phoneChangesAnswer>;
