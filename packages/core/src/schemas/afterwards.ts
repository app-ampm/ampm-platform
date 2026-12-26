import { z } from "zod";

import { isoDateTime, storableText, uuid } from "./common";

/*
 * What a family has once its wedding is over (module O, phase 4 slice 6d, CP-40, CP-41, D-428): the link to its photos, and
 * what it tells AMPM about how it was. All of it is CLIENT class; the team reads the feedback by its own right.
 */

export const GALLERY_NOTE_MAX = 200;
export const KEEP_DOING_MAX = 2000;
export const RATING_MAX = 5;

const NOT_A_LINK = "Paste the whole address, starting with https://";

/**
 * Where the photos and the film are: a site's https address, without a name or a password in it, which would let one site
 * pass for another.
 */
const galleryUrl = z
  .string()
  .trim()
  .max(2048, "This address is too long")
  .pipe(z.url({ protocol: /^https$/, hostname: z.regexes.domain, error: NOT_A_LINK }))
  .refine((url) => !/^https:\/\/[^/?#]*@/i.test(url), NOT_A_LINK);

/** The family's photos and film, wherever the photographer keeps them. */
export const galleryLink = z.object({
  url: z.string(),
  /** A line beside it: "612 are ready. The film comes by 28 March." */
  note: z.string().nullable(),
});
export type GalleryLink = z.infer<typeof galleryLink>;

/** Put the link in, change it, or take it away with nothing in its place. */
export const galleryRequest = z
  .object({
    gallery: z
      .object({ url: galleryUrl, note: storableText().max(GALLERY_NOTE_MAX).nullable() })
      .strict()
      .nullable(),
  })
  .strict();
export type GalleryRequest = z.infer<typeof galleryRequest>;

/** The link as the team has it; null while nobody has put one in. */
export const weddingGallery = z.object({ gallery: galleryLink.nullable() }).strict();
export type WeddingGallery = z.infer<typeof weddingGallery>;

const rating = z.number().int().min(1).max(RATING_MAX);

/** What one of the family tells AMPM, once. */
export const feedbackRequest = z
  .object({
    rating,
    /** "What should we keep doing?" */
    keepDoing: storableText().max(KEEP_DOING_MAX).nullable(),
    /** AMPM may quote it, without their names: only what they ticked themselves. */
    mayQuote: z.boolean(),
  })
  .strict();
export type FeedbackRequest = z.infer<typeof feedbackRequest>;

export const ownFeedback = z.object({
  rating,
  keepDoing: z.string().nullable(),
  mayQuote: z.boolean(),
  sentAt: isoDateTime,
});
export type OwnFeedback = z.infer<typeof ownFeedback>;

/** What a family's home shows once the wedding is over. */
export const familyAfterwards = z.object({
  gallery: galleryLink.nullable(),
  /** What the reader told AMPM; null until they do. */
  feedback: ownFeedback.nullable(),
  /** The reader is asked how it was: the wedding is over, and they have not told yet. */
  isAsked: z.boolean(),
});
export type FamilyAfterwards = z.infer<typeof familyAfterwards>;

/** What the family of a wedding told AMPM, for those of the team who read it (permission-matrix §5.15). */
export const weddingFeedback = z
  .object({
    items: z.array(ownFeedback.extend({ id: uuid, name: z.string() })),
  })
  .strict();
export type WeddingFeedback = z.infer<typeof weddingFeedback>;
