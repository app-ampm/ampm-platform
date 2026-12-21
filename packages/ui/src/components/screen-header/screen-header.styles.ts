import { variants, type VariantProps } from "../../lib/variants";

/**
 * A screen's header: the text block (eyebrow, title row, subtitle) with the round back button beside it,
 * and the page's actions. The eyebrow sits 6 above the title and the subtitle 12 below it.
 */
export const screenHeaderStyles = variants("", {
  variants: {
    size: { title: "", display: "", hero: "" },
    // A record's header on a card of its own.
    variant: { plain: "", panel: "p-5 md:p-5 lg:px-7 lg:py-6" },
  },
  defaultVariants: { size: "title", variant: "plain" },
});

export type ScreenHeaderStyleProps = VariantProps<typeof screenHeaderStyles>;
/** title: Gilda 36, 44 from 1024 · display: Gilda 64 for wide desktop pages · hero: 44, 64 from 1024, 88 from 1280. */
export type ScreenHeaderSize = NonNullable<ScreenHeaderStyleProps["size"]>;
/** plain (default): on the canvas · panel: on a card of its own, a record's header (T3). */
export type ScreenHeaderVariant = NonNullable<ScreenHeaderStyleProps["variant"]>;

/**
 * The text block and the actions: stacked on a phone, where the actions wrap under the subtitle; from
 * 768 the actions sit at the right of the whole block, centred on it (T2, T3, T4, T12).
 */
export const screenHeaderBodyStyles = "flex flex-col gap-4 md:flex-row md:items-center md:gap-6";
/**
 * The actions wrap rather than run off the edge: under the title on a phone, and onto a second line
 * at the right from 768 when the title needs its floor (a record's header on a tablet: T3).
 */
export const screenHeaderActionsStyles =
  "flex flex-row flex-wrap items-center gap-2 md:shrink md:justify-end";
/**
 * The round back button and the words beside it (App-Enquiry, Admin-Lead): 12 between them on a phone,
 * 14 from 768. Together they take the row, so the actions stay at its right; from 768 they keep the
 * button and the title's floor, so many actions wrap instead of covering the title.
 */
export const screenHeaderBackRowStyles =
  "flex min-w-0 flex-row items-center gap-3 md:min-w-72 md:shrink md:grow md:basis-0 md:gap-3.5";
/** The title and a status chip read together: the chip follows the title, wrapping under a long one. */
export const screenHeaderTitleGroupStyles =
  "flex flex-1 flex-row flex-wrap items-center gap-x-3 gap-y-1";

/**
 * The title's size per header size, on top of its Text variant. Desktop page titles are larger than a
 * phone's (T 39, D and C 41–68): a screen title steps up to 44 from 1024. The hero (D1's 86) starts
 * at 44 on a phone, where P1's title is 49, steps to 64 from 1024 and takes the full 88 from 1280.
 * D1 sets 88 in a 576 column; from 1024 to 1279 the sign-in's headline column is only 336 to 464
 * wide, and "Welcome" at 88 (about 350) broke inside the word on a 13-inch iPad held upright.
 */
export const screenHeaderTitleStyles = variants("", {
  variants: {
    size: {
      title: "lg:text-5xl",
      display: "md:text-5xl lg:text-5.5xl",
      hero: "text-5xl lg:text-6xl xl:text-7xl",
    },
    // Beside a back button a phone's title is 30, so a hotel's name still fits on its line.
    hasBack: { true: "text-3xl md:text-4xl", false: "" },
  },
  defaultVariants: { size: "title", hasBack: false },
});

// From 768 the title keeps 224 however many actions sit beside it, so it never collapses to a letter a line.
export const screenHeaderTextStyles = variants("flex flex-col gap-1.5 md:min-w-56 md:flex-1", {
  variants: {
    // D1: 22 between the hero title and its lead paragraph.
    size: { title: "gap-0.5", display: "", hero: "lg:gap-5.5" },
    hasBack: { true: "min-w-0 flex-1 gap-0.5 md:min-w-56 md:gap-0.5", false: "" },
  },
  defaultVariants: { size: "title", hasBack: false },
});
/** The title takes the room; a trailing avatar, badge or action keeps its own size at the right. */
export const screenHeaderTitleRowStyles = "flex flex-row items-center justify-between gap-3";
/** The subtitle; a hero's is D1's 18px lead paragraph, a reading line wide at most. */
export const screenHeaderSubtitleStyles = variants("mt-1.5", {
  variants: {
    size: {
      title: "mt-0 text-md md:text-base",
      display: "md:text-lg",
      hero: "lg:mt-0 lg:max-w-md lg:text-xl",
    },
    hasBack: { true: "mt-0 text-md md:text-base", false: "" },
  },
  defaultVariants: { size: "title", hasBack: false },
});
