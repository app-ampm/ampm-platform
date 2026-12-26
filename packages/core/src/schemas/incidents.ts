import { z } from "zod";

import { isoDateTime, optionalText, storableText, uuid } from "./common";
import { dayChange, dayContact, dayFunction, dayPerson } from "./wedding-day";

/*
 * What goes wrong at a wedding, who sees to it and what fixed it (module M, phase 4, TW-75, D-411). AMPM's own; the
 * family reads the title of one somebody showed them, and whether it is fixed.
 */

export const incidentCategory = z.enum([
  "guest",
  "vendor",
  "venue",
  "safety",
  "transport",
  "other",
]);
export type IncidentCategory = z.infer<typeof incidentCategory>;

/** How bad it is, the least first. `critical` is danger to people or to the function. */
export const incidentSeverity = z.enum(["low", "medium", "high", "critical"]);
export type IncidentSeverity = z.infer<typeof incidentSeverity>;

/** `open` while nobody has it, `escalated` once it went up to the Super Admins (permission-matrix §7). */
export const incidentStatus = z.enum([
  "open",
  "assigned",
  "in_progress",
  "escalated",
  "resolved",
  "closed",
]);
export type IncidentStatus = z.infer<typeof incidentStatus>;

/** What a line of an incident tells: something that was done with it, or a `note` somebody wrote. */
export const incidentLineKind = z.enum([
  "reported",
  "given",
  "started",
  "went_up",
  "note",
  "fixed",
  "closed",
  "reopened",
]);
export type IncidentLineKind = z.infer<typeof incidentLineKind>;

export const MAX_INCIDENTS = 300;
export const MAX_INCIDENT_LINES = 300;
export const MAX_INCIDENT_PHOTOS = 10;
/** The largest a photo of one may be as it is sent; AMPM keeps it smaller. */
export const INCIDENT_PHOTO_MAX_BYTES = 15 * 1024 * 1024;
export const INCIDENT_TITLE_MAX = 200;
export const INCIDENT_TEXT_MAX = 4000;
const NAME_MAX = 120;
/** As it is read out over the phone: digits, with a plus, spaces and dashes. */
const PHONE = /^\+?[\d][\d\s-]{4,30}$/;

export const incidentLine = z
  .object({
    id: uuid,
    kind: incidentLineKind,
    /** When it happened, which is earlier than when it was sent after a time without a signal. */
    at: isoDateTime,
    /** Null for what the system did by itself. */
    by: z.string().nullable(),
    /** Whom it was given to. */
    to: z.string().nullable(),
    /** What was written, or what fixed it. */
    text: z.string().nullable(),
  })
  .strict();
export type IncidentLine = z.infer<typeof incidentLine>;

/** What was photographed of one, for the team alone; its links last 15 minutes. */
export const incidentPhoto = z
  .object({
    id: uuid,
    by: dayPerson,
    /** When it was taken, which is earlier than when it was sent after a time without a signal. */
    at: isoDateTime,
    thumbnailUrl: z.string(),
    webUrl: z.string(),
  })
  .strict();
export type IncidentPhoto = z.infer<typeof incidentPhoto>;

/** Who has it: one of AMPM's, or a name with a number for somebody who is not. */
export const incidentHolder = z
  .object({ userId: uuid.nullable(), name: z.string(), phone: z.string().nullable() })
  .strict();
export type IncidentHolder = z.infer<typeof incidentHolder>;

export const incident = z
  .object({
    id: uuid,
    /** The function it happened at; null for one at none. */
    functionId: uuid.nullable(),
    category: incidentCategory,
    severity: incidentSeverity,
    title: z.string(),
    description: z.string().nullable(),
    status: incidentStatus,
    reportedBy: dayPerson,
    reportedAt: isoDateTime,
    holder: incidentHolder.nullable(),
    /** When whoever has it looks at it again. */
    nextCheckAt: isoDateTime.nullable(),
    /** When it goes up by itself unless somebody has it by then; null for one that doesn't. */
    goesUpAt: isoDateTime.nullable(),
    wentUpAt: isoDateTime.nullable(),
    fixedAt: isoDateTime.nullable(),
    fixedBy: z.string().nullable(),
    /** What fixed it. */
    fix: z.string().nullable(),
    isShownToFamily: z.boolean(),
    /** Everything said and done, the first line first. */
    lines: z.array(incidentLine),
    /** As they were taken, the first one first. */
    photos: z.array(incidentPhoto),
    version: z.number().int().positive(),
  })
  .strict();
export type Incident = z.infer<typeof incident>;

export const weddingIncidents = z
  .object({
    functions: z.array(dayFunction),
    /** The newest first. */
    incidents: z.array(incident),
    /** The wedding's own people, who may be given one. */
    people: z.array(dayContact),
    /** Whom one goes up to: the Super Admins. */
    seniors: z.array(dayContact),
  })
  .strict();
export type WeddingIncidents = z.infer<typeof weddingIncidents>;

export const incidentHolderSent = z.union([
  z.object({ userId: uuid }).strict(),
  z
    .object({
      name: storableText().min(1).max(NAME_MAX),
      phone: z.string().trim().regex(PHONE, "Enter a phone number").nullable(),
    })
    .strict(),
]);
export type IncidentHolderSent = z.infer<typeof incidentHolderSent>;

const incidentFields = z
  .object({
    functionId: uuid.nullable(),
    category: incidentCategory,
    severity: incidentSeverity,
    title: storableText().min(1).max(INCIDENT_TITLE_MAX),
    description: optionalText(INCIDENT_TEXT_MAX),
  })
  .strict();

const { happenedAt } = dayChange;

/*
 * Each of these is there twice: as it is asked of AMPM, and without the version and the time, which is all of it that a
 * phone without a signal keeps (`phone-changes.ts`).
 */

export const incidentReport = incidentFields
  .extend({ holder: incidentHolderSent.nullable() })
  .strict();
export type IncidentReport = z.infer<typeof incidentReport>;
/** Report one, with who sees to it where that is known. */
export const incidentCreateRequest = incidentReport.extend({ happenedAt }).strict();
export type IncidentCreateRequest = z.infer<typeof incidentCreateRequest>;
export type IncidentCreateInput = z.input<typeof incidentCreateRequest>;

/** Only what changes of what it says, when somebody looks at it again, and whether the family reads of it. */
export const incidentUpdateRequest = incidentFields
  .extend({ nextCheckAt: isoDateTime.nullable(), isShownToFamily: z.boolean() })
  .partial()
  .strict()
  .refine((sent) => Object.keys(sent).length > 0, "Change something");
export type IncidentUpdateRequest = z.infer<typeof incidentUpdateRequest>;

export const incidentGiving = z
  .object({ holder: incidentHolderSent, nextCheckAt: isoDateTime.nullable() })
  .strict();
export type IncidentGiving = z.infer<typeof incidentGiving>;
/** Give it to somebody, whoever had it before. */
export const incidentGiveRequest = incidentGiving.extend(dayChange).strict();
export type IncidentGiveRequest = z.infer<typeof incidentGiveRequest>;

export const incidentMoving = z
  .object({ status: incidentStatus, text: optionalText(INCIDENT_TEXT_MAX) })
  .strict();
export type IncidentMoving = z.infer<typeof incidentMoving>;
/** Say where one is, with words where there are any: why it goes up or comes back, or what fixed it. */
export const incidentMoveRequest = incidentMoving.extend(dayChange).strict();
export type IncidentMoveRequest = z.infer<typeof incidentMoveRequest>;

export const incidentWriting = z
  .object({ text: storableText().min(1).max(INCIDENT_TEXT_MAX) })
  .strict();
export type IncidentWriting = z.infer<typeof incidentWriting>;
/** Write something down about one, for everybody who reads it. */
export const incidentNoteRequest = incidentWriting.extend({ happenedAt }).strict();
export type IncidentNoteRequest = z.infer<typeof incidentNoteRequest>;

/** What is said of a photo beside its bytes, in the address they are sent to. */
export const incidentPhotoSent = z
  .object({
    takenAt: isoDateTime,
    /** What the phone's clock says now, which puts the time it kept right. */
    sentAt: isoDateTime,
    /** Whose it is: AMPM takes none that comes with somebody else's sign-in. */
    madeBy: uuid,
  })
  .strict();
export type IncidentPhotoSent = z.infer<typeof incidentPhotoSent>;

/** What the family reads of one, once somebody showed it to them: never what it says, who has it or how bad it is. */
export const clientIncident = z
  .object({ id: uuid, title: z.string(), status: z.enum(["being_fixed", "fixed"]) })
  .strict();
export type ClientIncident = z.infer<typeof clientIncident>;
export const clientIncidentList = z.object({ items: z.array(clientIncident) }).strict();
export type ClientIncidentList = z.infer<typeof clientIncidentList>;

const minutes = (given: number) => z.number().int().min(1).max(240).default(given);

/** After how many minutes one that nobody was given goes up by itself (D-411). Low and medium ones never do. */
export const incidentPolicy = z.object({ criticalMinutes: minutes(15), highMinutes: minutes(15) });
export type IncidentPolicy = z.infer<typeof incidentPolicy>;
