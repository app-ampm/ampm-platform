import { z } from "zod";

import { isoDateTime, optionalText, storableText, uuid } from "./common";
import { functionReadiness } from "./wedding-functions";

/*
 * What has to be right before a function goes live (module F, phase 4 slice 1a, TW-74, D-401): its checks, each with
 * somebody to see to it and a time. How ready the function is follows from them (`readinessOf`) and is never written by
 * hand. All of it is the team's own: no family view carries a check.
 */

/** Where a check stands. One that is stuck says why; one that does not apply is never a required one. */
export const checkStatus = z.enum(["pending", "blocked", "done", "not_applicable"]);
export type CheckStatus = z.infer<typeof checkStatus>;

export const MAX_CHECKS = 60;
const TITLE_MAX = 160;
const NAME_MAX = 120;
const REASON_MAX = 1000;
/** Half a year before the function: further away than anything is checked. */
const MINUTES_BEFORE_MOST = 180 * 24 * 60;

/** Who sees to a check: somebody of AMPM's, or a name typed in for somebody who is not, such as the hotel. */
export const checkOwner = z.object({ userId: uuid.nullable(), name: z.string() }).strict();
export type CheckOwner = z.infer<typeof checkOwner>;

export const readinessCheck = z
  .object({
    id: uuid,
    title: z.string(),
    /** Its function does not go live while this is open. */
    isRequired: z.boolean(),
    owner: checkOwner.nullable(),
    dueAt: isoDateTime.nullable(),
    status: checkStatus,
    /** What it is stuck on. */
    blockedReason: z.string().nullable(),
    doneBy: z.string().nullable(),
    doneAt: isoDateTime.nullable(),
    /** Goes up by one with each change, so a change made on an older one is known as such. */
    version: z.number().int().positive(),
  })
  .strict();
export type ReadinessCheck = z.infer<typeof readinessCheck>;

/** One function with its checks, in their order. */
export const functionChecks = z
  .object({
    function: z
      .object({
        id: uuid,
        name: z.string(),
        functionDate: z.iso.date(),
        startTime: z.string().nullable(),
        venue: z.string().nullable(),
      })
      .strict(),
    readiness: functionReadiness,
    /** Null until it was given its checks. */
    checks: z.array(readinessCheck).nullable(),
  })
  .strict();
export type FunctionChecks = z.infer<typeof functionChecks>;

export const weddingReadiness = z
  .object({
    /** The functions that stand, in the order of the wedding. */
    functions: z.array(functionChecks),
    /** Whom a check may be given to, for whoever gives them out; nobody for the others. */
    people: z.array(z.object({ id: uuid, name: z.string() }).strict()),
  })
  .strict();
export type WeddingReadiness = z.infer<typeof weddingReadiness>;

/** Give functions their checks from AMPM's template: these, or every one that has none yet. */
export const readinessStartRequest = z
  .object({ functionIds: z.array(uuid).min(1).max(100).optional() })
  .strict();
export type ReadinessStartRequest = z.infer<typeof readinessStartRequest>;

const ownerSent = z
  .union([
    z.object({ userId: uuid }).strict(),
    z.object({ name: storableText().min(1).max(NAME_MAX) }).strict(),
  ])
  .nullable();
export type CheckOwnerSent = z.infer<typeof ownerSent>;

const checkFields = {
  title: storableText().min(1, "Say what is checked").max(TITLE_MAX),
  isRequired: z.boolean(),
  owner: ownerSent,
  dueAt: isoDateTime.nullable(),
};

export const checkCreateRequest = z
  .object({
    ...checkFields,
    isRequired: checkFields.isRequired.default(true),
    owner: checkFields.owner.default(null),
    dueAt: checkFields.dueAt.default(null),
  })
  .strict();
export type CheckCreateRequest = z.infer<typeof checkCreateRequest>;
export type CheckCreateInput = z.input<typeof checkCreateRequest>;

/** What a check says, who sees to it and by when. Where it stands is marked apart (`checkMarkRequest`). */
export const checkUpdateRequest = z
  .object(checkFields)
  .partial()
  .strict()
  .refine((sent) => Object.keys(sent).length > 0, "Change something");
export type CheckUpdateRequest = z.infer<typeof checkUpdateRequest>;

/**
 * What a phone says of a change it makes on the day, whatever is changed: the version it saw, and when it really
 * happened, which is earlier than when it is sent after a time without a signal.
 */
export const dayChange = {
  version: z.number().int().positive(),
  happenedAt: isoDateTime.optional(),
};

/** Mark where a check stands. */
export const checkMarkRequest = z
  .object({
    status: checkStatus,
    blockedReason: optionalText(REASON_MAX).default(null),
    ...dayChange,
  })
  .strict()
  .superRefine(({ status, blockedReason }, ctx) => {
    if ((status === "blocked") === (blockedReason !== null)) return;
    const message =
      status === "blocked" ? "Say what it is stuck on" : "Only a stuck check has a reason";
    ctx.addIssue({ code: "custom", path: ["blockedReason"], message });
  });
export type CheckMarkRequest = z.infer<typeof checkMarkRequest>;
export type CheckMarkInput = z.input<typeof checkMarkRequest>;

/** A check as AMPM's template has it, for every function it is given to. */
export const checklistTemplateItem = z
  .object({
    title: storableText().min(1, "Say what is checked").max(TITLE_MAX),
    isRequired: z.boolean(),
    /** Who sees to it when that is never one of AMPM's own: "Hotel", "DJ". */
    ownerName: optionalText(NAME_MAX),
    /** How long before the function it is due; null for one with no time. */
    minutesBefore: z.number().int().min(0).max(MINUTES_BEFORE_MOST).nullable(),
  })
  .strict();
export type ChecklistTemplateItem = z.infer<typeof checklistTemplateItem>;

const hasTwins = (items: readonly { readonly title: string }[]): boolean =>
  new Set(items.map(({ title }) => title.toLowerCase())).size < items.length;

export const checklistTemplate = z
  .object({ items: z.array(checklistTemplateItem).max(MAX_CHECKS) })
  .strict();
export type ChecklistTemplate = z.infer<typeof checklistTemplate>;

export const checklistTemplateRequest = checklistTemplate.refine(({ items }) => !hasTwins(items), {
  path: ["items"],
  message: "Two checks have the same name",
});
export type ChecklistTemplateInput = z.input<typeof checklistTemplateRequest>;
