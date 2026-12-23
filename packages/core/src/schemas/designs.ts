import { z } from "zod";

import { isoDateTime, optionalText, storableText, uuid } from "./common";
import { mediaAssetCreateRequest, mediaRightsStatus, mediaScanStatus } from "./media";

/*
 * A wedding's designs as the team works on them (module I, TW-40, D-336): the décor of a function, a mood board, the
 * invitation. A design is worked on version by version, and a version is fixed once the family was shown it (AC-09.1).
 * The brief and the team's notes are INTERNAL; the family's own model is in `client-designs.ts` (CP-28, CP-29).
 */

/** What a design is of (data-model §11). */
export const designCategory = z.enum([
  "concept",
  "moodboard",
  "render",
  "invitation",
  "save_the_date",
  "stationery",
  "signage",
  "other",
]);
export type DesignCategory = z.infer<typeof designCategory>;

/** Where a design stands, which its versions decide (permission-matrix §7). `review` is with the family. */
export const designStatus = z.enum(["briefing", "in_progress", "review", "approved", "archived"]);
export type DesignStatus = z.infer<typeof designStatus>;

/** Where one version stands. `shared` waits for the family. */
export const designVersionStatus = z.enum([
  "draft",
  "shared",
  "revision_requested",
  "approved",
  "rejected",
  "superseded",
  "withdrawn",
]);
export type DesignVersionStatus = z.infer<typeof designVersionStatus>;

/** The most designs one wedding keeps, those put away included, so that they are read in one go. */
export const MAX_WEDDING_DESIGNS = 200;
/** The most pictures one version has. */
export const MAX_DESIGN_PICTURES = 12;

const person = z.object({ id: uuid, name: z.string() }).strict();

/** One picture of a version, as the team keeps it. */
export const designPicture = z
  .object({
    id: uuid,
    caption: z.string().nullable(),
    scanStatus: mediaScanStatus,
    rightsStatus: mediaRightsStatus,
    /** 15-minute links; null until the picture has arrived and been checked. */
    thumbnailUrl: z.string().nullable(),
    webUrl: z.string().nullable(),
  })
  .strict();
export type DesignPicture = z.infer<typeof designPicture>;

const versionFields = {
  id: uuid,
  versionNumber: z.number().int().positive(),
  status: designVersionStatus,
  /** What it shows, or what changed, in the words the family reads. */
  summary: z.string().nullable(),
  /** When the family was shown it, and by whom; null for a draft. */
  shared: z.object({ at: isoDateTime, by: person }).strict().nullable(),
  /** The question it is, or was, to the family; null for a draft. */
  approvalId: uuid.nullable(),
  /** How many notes the team left on it, which no family reads. */
  noteCount: z.number().int().nonnegative(),
  /** The last day the family was asked to answer by; null for a draft. */
  answerBy: z.iso.date().nullable(),
  /** What the family said, in the words of whoever settled it; null while they have not answered. */
  answer: z
    .object({ at: isoDateTime, by: person, comment: z.string().nullable() })
    .strict()
    .nullable(),
};

/** The version a design stands at, as the list shows it. */
export const designCurrentVersion = z
  .object({
    ...versionFields,
    /** Its first picture, as 15-minute links: in small for a card, and larger. Null while it has none. */
    cover: z
      .object({ thumbnailUrl: z.string().nullable(), webUrl: z.string().nullable() })
      .strict()
      .nullable(),
  })
  .strict();
export type DesignCurrentVersion = z.infer<typeof designCurrentVersion>;

/** One version with its pictures. */
export const designVersion = z
  .object({
    ...versionFields,
    pictures: z.array(designPicture),
    updatedAt: isoDateTime,
  })
  .strict();
export type DesignVersion = z.infer<typeof designVersion>;

const designFields = {
  id: uuid,
  title: z.string(),
  category: designCategory,
  /** The one of the wedding's functions it is for; null when it is for all of it. */
  function: person.extend({ typeKey: z.string() }).strict().nullable(),
  status: designStatus,
  /** Who works on it. */
  owner: person,
  /** INTERNAL: what AMPM wants of it. */
  brief: z.string().nullable(),
  /** The family can see at least one version of it. */
  isShownToFamily: z.boolean(),
  /**
   * How many of the family's comments AMPM has still to answer, on the version it now talks about; 0 for a reader who
   * may not read them.
   */
  unansweredCount: z.number().int().nonnegative(),
  updatedAt: isoDateTime,
};

/** One design as the list shows it: with the newest version it has. */
export const designListItem = z
  .object({ ...designFields, current: designCurrentVersion.nullable() })
  .strict();
export type DesignListItem = z.infer<typeof designListItem>;

/** Every design of a wedding, those with the family first and those put away last. */
export const designList = z.object({ items: z.array(designListItem) }).strict();
export type DesignList = z.infer<typeof designList>;

/** One design with every version of it, the newest first. */
export const designDetail = z
  .object({ ...designFields, versions: z.array(designVersion) })
  .strict();
export type DesignDetail = z.infer<typeof designDetail>;

/** Whom a design can be given to: those of the wedding who may work on its designs. */
export const designPeople = z.object({ items: z.array(person) }).strict();
export type DesignPeople = z.infer<typeof designPeople>;

const requestFields = {
  title: storableText().min(1, "Give it a name").max(255),
  category: designCategory,
  functionId: uuid.nullable(),
  brief: optionalText(10_000),
  ownerUserId: uuid,
};

/** Begin a design. Nobody outside the team sees it until a version of it is shared. */
export const designCreateRequest = z
  .object({
    ...requestFields,
    functionId: requestFields.functionId.default(null),
    brief: requestFields.brief.default(null),
  })
  .strict();
export type DesignCreateRequest = z.infer<typeof designCreateRequest>;
export type DesignCreateInput = z.input<typeof designCreateRequest>;

/** Change what a design is called, what it is for, its brief, or who works on it. Only the fields sent change. */
export const designUpdateRequest = z
  .object(requestFields)
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type DesignUpdateRequest = z.infer<typeof designUpdateRequest>;

const summary = optionalText(2000);

/** Start the next version. A design has one version in the making at a time. */
export const designVersionCreateRequest = z.object({ summary: summary.default(null) }).strict();
export type DesignVersionCreateRequest = z.infer<typeof designVersionCreateRequest>;
export type DesignVersionCreateInput = z.input<typeof designVersionCreateRequest>;

/** Change the words of a draft; a version the family was shown takes no change (409). */
export const designVersionUpdateRequest = z.object({ summary }).strict();
export type DesignVersionUpdateRequest = z.infer<typeof designVersionUpdateRequest>;

/** Show a draft to the family and ask for their answer, by a day AMPM may choose. */
export const designShareRequest = z.object({ answerBy: z.iso.date().optional() }).strict();
export type DesignShareRequest = z.infer<typeof designShareRequest>;

/** Write down a picture of a draft; its bytes are sent after it. AMPM's own work unless it says otherwise. */
export const designPictureCreateRequest = z
  .object({
    mimeType: mediaAssetCreateRequest.shape.mimeType,
    sizeBytes: mediaAssetCreateRequest.shape.sizeBytes,
    caption: mediaAssetCreateRequest.shape.caption,
    rightsStatus: mediaRightsStatus.default("owned"),
  })
  .strict();
export type DesignPictureCreateRequest = z.infer<typeof designPictureCreateRequest>;
export type DesignPictureCreateInput = z.input<typeof designPictureCreateRequest>;

/** Change a picture's caption, or whether AMPM may use it. Only the fields sent change. */
export const designPictureUpdateRequest = z
  .object({ caption: mediaAssetCreateRequest.shape.caption, rightsStatus: mediaRightsStatus })
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type DesignPictureUpdateRequest = z.infer<typeof designPictureUpdateRequest>;

/** The answer to a delete: the design, or the version, that is gone. */
export const designRemoved = z.object({ id: uuid }).strict();
export type DesignRemoved = z.infer<typeof designRemoved>;
