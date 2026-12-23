import { z } from "zod";

import { isoDateTime, optionalText, storableText, uuid } from "./common";
import { teamCover, teamPicture } from "./record-pictures";
import { teamVersionFields } from "./shown-versions";

/*
 * What a wedding's guests will be sent, as the team prepares it (module J, TW-41, D-338): the save the date, the
 * invitation, a reminder, an update. Each is worked on version by version, and the family says yes to one version as a
 * whole: its pictures, and its words for both sides. Sending one is a later step of its own (Phase 3): nothing here
 * names a guest, and a yes sends nothing (AC-09.7).
 */

/** What an invitation is (data-model §12). */
export const invitationType = z.enum(["save_the_date", "invitation", "reminder", "update"]);
export type InvitationType = z.infer<typeof invitationType>;

/** How it is meant to reach the guests. */
export const invitationChannel = z.enum(["whatsapp", "email", "sms", "print"]);
export type InvitationChannel = z.infer<typeof invitationChannel>;

/**
 * Where an invitation stands, which its versions decide (permission-matrix §7). `review` is with the family, `draft`
 * with the team, and `closed` was put away. What follows a sending comes with it (Phase 3).
 */
export const invitationStatus = z.enum(["draft", "review", "approved", "closed"]);
export type InvitationStatus = z.infer<typeof invitationStatus>;

/** The most invitations one wedding keeps, those put away included, so that they are read in one go. */
export const MAX_WEDDING_INVITATIONS = 50;

/** Whose guests some words are for: everyone's, or one side's. */
export const invitationSide = z.enum(["both", "bride", "groom"]);
export type InvitationSide = z.infer<typeof invitationSide>;

const wordsFor = z.object({
  side: invitationSide,
  text: storableText().min(1, "Write the words").max(5000),
});

/** The words of a version, in the order they are read: one text for everyone, or one for each side. */
export const invitationWords = z.array(
  z.object({ side: invitationSide, text: z.string() }).strict(),
);
export type InvitationWords = z.infer<typeof invitationWords>;

/**
 * Whether the words are all there: one text for everyone, or one for the bride's side and one for the groom's.
 *
 * @example
 * areWordsWhole([{ side: "bride", text: "…" }]); // false: the groom's side has none yet
 */
export function areWordsWhole(words: readonly { readonly side: InvitationSide }[]): boolean {
  const has = (side: InvitationSide): boolean => words.some((each) => each.side === side);
  return has("both") || (has("bride") && has("groom"));
}

const wordsRequest = z
  .array(wordsFor.strict())
  .max(2)
  .refine(
    (words) => new Set(words.map(({ side }) => side)).size === words.length,
    "One text for each side",
  )
  .refine(
    (words) => words.length < 2 || words.every(({ side }) => side !== "both"),
    "Write one text for everyone, or one for each side",
  );

/** The version an invitation stands at, as the list shows it. */
export const invitationCurrentVersion = z
  .object({
    ...teamVersionFields,
    /** Its first picture; null while it has none. */
    cover: teamCover.nullable(),
  })
  .strict();
export type InvitationCurrentVersion = z.infer<typeof invitationCurrentVersion>;

/** One version with its words and its pictures. */
export const invitationVersion = z
  .object({
    ...teamVersionFields,
    words: invitationWords,
    pictures: z.array(teamPicture),
    updatedAt: isoDateTime,
  })
  .strict();
export type InvitationVersion = z.infer<typeof invitationVersion>;

const channels = z
  .array(invitationChannel)
  .min(1, "Choose how it reaches the guests")
  .refine((given) => new Set(given).size === given.length, "Each way once");

const invitationFields = {
  id: uuid,
  title: z.string(),
  type: invitationType,
  channels: z.array(invitationChannel),
  /** The one of the wedding's designs its cards are drawn as, and whether the family agreed to a version of that. */
  design: z.object({ id: uuid, title: z.string(), isAgreed: z.boolean() }).strict().nullable(),
  status: invitationStatus,
  /** The family can see at least one version of it. */
  isShownToFamily: z.boolean(),
  updatedAt: isoDateTime,
};

/** One invitation as the list shows it. */
export const invitationListItem = z
  .object({ ...invitationFields, current: invitationCurrentVersion.nullable() })
  .strict();
export type InvitationListItem = z.infer<typeof invitationListItem>;

/** Every invitation of a wedding, those with the family first and those put away last. */
export const invitationList = z.object({ items: z.array(invitationListItem) }).strict();
export type InvitationList = z.infer<typeof invitationList>;

/** One invitation with every version of it, the newest first. */
export const invitationDetail = z
  .object({ ...invitationFields, versions: z.array(invitationVersion) })
  .strict();
export type InvitationDetail = z.infer<typeof invitationDetail>;

const requestFields = {
  title: storableText().min(1, "Give it a name").max(255),
  type: invitationType,
  channels,
  designId: uuid.nullable(),
};

/** Begin an invitation. Nobody outside the team sees it until a version of it is shared. */
export const invitationCreateRequest = z
  .object({ ...requestFields, designId: requestFields.designId.default(null) })
  .strict();
export type InvitationCreateRequest = z.infer<typeof invitationCreateRequest>;
export type InvitationCreateInput = z.input<typeof invitationCreateRequest>;

/** Change what it is called, what it is, how it goes out, or its design. Only the fields sent change. */
export const invitationUpdateRequest = z
  .object(requestFields)
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type InvitationUpdateRequest = z.infer<typeof invitationUpdateRequest>;

const summary = optionalText(2000);

/** Which pictures a new version begins with: none, those of the version before it, or its design's as agreed. */
export const invitationPicturesFrom = z.enum(["nothing", "version_before", "design"]);
export type InvitationPicturesFrom = z.infer<typeof invitationPicturesFrom>;

/** Start the next version. An invitation has one version in the making at a time. */
export const invitationVersionCreateRequest = z
  .object({
    summary: summary.default(null),
    words: wordsRequest.default([]),
    picturesFrom: invitationPicturesFrom.default("nothing"),
  })
  .strict();
export type InvitationVersionCreateRequest = z.infer<typeof invitationVersionCreateRequest>;
export type InvitationVersionCreateInput = z.input<typeof invitationVersionCreateRequest>;

/** Change what a draft says; a version the family was shown takes no change (409). Only the fields sent change. */
export const invitationVersionUpdateRequest = z
  .object({ summary, words: wordsRequest })
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type InvitationVersionUpdateRequest = z.infer<typeof invitationVersionUpdateRequest>;
