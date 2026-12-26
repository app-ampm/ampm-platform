import { z } from "zod";

import { money, isoDateTime, optionalText, storableText, uuid } from "./common";
import { dayChange, dayFunction, dayPerson } from "./wedding-day";

/*
 * Who performs at a wedding's functions, and what a stage needs (module H, TW-64, AC-13.4, D-405). All of it is the
 * team's own; what an artist is paid is read and written apart (RESTRICTED-FINANCE).
 */

/** How far an act is: still looked for, held for us, booked, done, or off. */
export const artistStatus = z.enum(["enquiry", "held", "confirmed", "performed", "cancelled"]);
export type ArtistStatus = z.infer<typeof artistStatus>;

export const productionCategory = z.enum([
  "sound",
  "lighting",
  "stage",
  "led",
  "tent",
  "props",
  "sfx",
  "power",
  "other",
]);
export type ProductionCategory = z.infer<typeof productionCategory>;

/** Where a thing is, from the list to the van home: `struck` is taken down again. */
export const productionStatus = z.enum([
  "planned",
  "ordered",
  "delivered",
  "installed",
  "tested",
  "struck",
]);
export type ProductionStatus = z.infer<typeof productionStatus>;

export const MAX_ARTISTS = 40;
export const MAX_PRODUCTION_ITEMS = 200;
export const MAX_ARTIST_FILES = 10;
export const QUANTITY_MOST = 9_999;
const NAME_MAX = 160;
const TEXT_MAX = 2000;
/** The most an act is paid, in paise: a hundred crore rupees, which the column holds. */
export const ARTIST_FEE_MOST = 100_000_000_000;

/** A vendor of the wedding, by the option it was chosen as. */
export const dayVendor = z.object({ optionId: uuid, name: z.string() }).strict();
export type DayVendor = z.infer<typeof dayVendor>;

/** A paper kept with an act: its rider, a list of songs, a track. */
export const artistFile = z
  .object({
    id: uuid,
    title: z.string(),
    mimeType: z.string(),
    isRider: z.boolean(),
    addedAt: isoDateTime,
  })
  .strict();
export type ArtistFile = z.infer<typeof artistFile>;

export const artistBooking = z
  .object({
    id: uuid,
    /** What is performed: "Sangeet set", "Shehnai, live". */
    performance: z.string(),
    /** Null while nobody is found for it. */
    artistName: z.string().nullable(),
    /** Null for the family's own, and for one no vendor of the wedding brings. */
    vendor: dayVendor.nullable(),
    startsAt: isoDateTime.nullable(),
    endsAt: isoDateTime.nullable(),
    status: artistStatus,
    /** What they need where they wait: a room, a meal, tea. */
    hospitality: z.string().nullable(),
    travel: z.string().nullable(),
    files: z.array(artistFile),
    version: z.number().int().positive(),
  })
  .strict();
export type ArtistBooking = z.infer<typeof artistBooking>;

export const productionItem = z
  .object({
    id: uuid,
    category: productionCategory,
    description: z.string(),
    quantity: z.number().int().positive(),
    status: productionStatus,
    owner: dayPerson.nullable(),
    vendor: dayVendor.nullable(),
    /** The check of its function it ticks once it is tested, with everything else linked to it. */
    checkId: uuid.nullable(),
    /** When it has to be there and working. */
    readyBy: isoDateTime.nullable(),
    notes: z.string().nullable(),
    version: z.number().int().positive(),
  })
  .strict();
export type ProductionItem = z.infer<typeof productionItem>;

export const functionProduction = z
  .object({
    function: dayFunction,
    /** By when they perform; those with no time yet last. */
    artists: z.array(artistBooking),
    /** By when they have to be there; those with no time yet last. */
    items: z.array(productionItem),
    /** The checks a thing of this function may be linked to. */
    checks: z.array(z.object({ id: uuid, title: z.string() }).strict()),
  })
  .strict();
export type FunctionProduction = z.infer<typeof functionProduction>;

export const weddingProduction = z
  .object({
    functions: z.array(functionProduction),
    /** Whom a thing may be given to, and which vendors may bring one; nobody for those who only read. */
    people: z.array(dayPerson),
    vendors: z.array(dayVendor.extend({ category: z.string() }).strict()),
  })
  .strict();
export type WeddingProduction = z.infer<typeof weddingProduction>;

/** What is wrong with the times an act is sent with, here for the server and the form alike. */
export const slotFault = (startsAt: string | null, endsAt: string | null): string | undefined => {
  if (endsAt === null) return undefined;
  if (startsAt === null) return "Say when it starts too";
  return Date.parse(endsAt) > Date.parse(startsAt) ? undefined : "It ends before it starts";
};

const artistFields = z
  .object({
    performance: storableText().min(1, "Say what is performed").max(NAME_MAX),
    artistName: optionalText(NAME_MAX),
    vendorOptionId: uuid.nullable(),
    startsAt: isoDateTime.nullable(),
    endsAt: isoDateTime.nullable(),
    hospitality: optionalText(TEXT_MAX),
    travel: optionalText(TEXT_MAX),
  })
  .strict();

export const artistCreateRequest = artistFields.extend({ functionId: uuid }).strict();
export type ArtistCreateRequest = z.infer<typeof artistCreateRequest>;
export type ArtistCreateInput = z.input<typeof artistCreateRequest>;
/** Only what changes. */
export const artistUpdateRequest = artistFields
  .partial()
  .strict()
  .refine((sent) => Object.keys(sent).length > 0, "Change something");
export type ArtistUpdateRequest = z.infer<typeof artistUpdateRequest>;
export const artistMoveRequest = z.object({ status: artistStatus, ...dayChange }).strict();
export type ArtistMoveRequest = z.infer<typeof artistMoveRequest>;

const itemFields = z
  .object({
    category: productionCategory,
    description: storableText().min(1, "Say what it is").max(NAME_MAX),
    quantity: z.number().int().min(1).max(QUANTITY_MOST),
    ownerId: uuid.nullable(),
    vendorOptionId: uuid.nullable(),
    checkId: uuid.nullable(),
    readyBy: isoDateTime.nullable(),
    notes: optionalText(TEXT_MAX),
  })
  .strict();

export const productionItemCreateRequest = itemFields.extend({ functionId: uuid }).strict();
export type ProductionItemCreateRequest = z.infer<typeof productionItemCreateRequest>;
export type ProductionItemCreateInput = z.input<typeof productionItemCreateRequest>;
export const productionItemUpdateRequest = itemFields
  .partial()
  .strict()
  .refine((sent) => Object.keys(sent).length > 0, "Change something");
export type ProductionItemUpdateRequest = z.infer<typeof productionItemUpdateRequest>;
export const productionItemMoveRequest = z
  .object({ status: productionStatus, ...dayChange })
  .strict();
export type ProductionItemMoveRequest = z.infer<typeof productionItemMoveRequest>;

/** What each act is paid, for those who read AMPM's own costs. */
export const artistFees = z
  .object({ items: z.array(z.object({ artistId: uuid, fee: money }).strict()) })
  .strict();
export type ArtistFees = z.infer<typeof artistFees>;
export const artistFeeRequest = z
  .object({
    fee: money
      .extend({ minor: z.number().int().min(0).max(ARTIST_FEE_MOST) })
      .strict()
      .nullable(),
  })
  .strict();
export type ArtistFeeRequest = z.infer<typeof artistFeeRequest>;

/** A file for an act: its bytes are the body, its name and whether it is the rider beside it. */
export const artistFileUploadQuery = z
  .object({
    title: storableText().min(1).max(NAME_MAX),
    isRider: z.enum(["true", "false"]).transform((text) => text === "true"),
  })
  .strict();
export type ArtistFileUploadQuery = z.infer<typeof artistFileUploadQuery>;
