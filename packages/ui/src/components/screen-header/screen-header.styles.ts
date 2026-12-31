import { variants, type VariantProps } from "../../lib/variants";

/**
 * A screen's header: the way back, the eyebrow, the title row and the subtitle, with the page's actions at the foot of
 * its right side. The title is `title` on the team's pages and `display` or `hero` on the family's.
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
/** title: 42, 60 from 1024 · display: 50, 60 from 768, 76 from 1024 · hero: 50, 76 from 768, 96 from 1280. */
export type ScreenHeaderSize = NonNullable<ScreenHeaderStyleProps["size"]>;
/** plain (default): on the canvas · panel: on a card of its own, a record's header (T3). */
export type ScreenHeaderVariant = NonNullable<ScreenHeaderStyleProps["variant"]>;

/**
 * The text block and the actions: stacked on a phone, where the actions wrap under the subtitle; from
 * 768 the actions stand at the right, level with the last line of the text (ALead, AFunctions).
 */
export const screenHeaderBodyStyles = variants("flex flex-col gap-4", {
  variants: {
    size: {
      title: "md:flex-row md:items-end md:gap-8",
      display: "md:flex-row md:items-end md:gap-8",
      // At 76 and more a tablet has no room for buttons beside it.
      hero: "lg:flex-row lg:items-end lg:gap-8",
    },
  },
  defaultVariants: { size: "title" },
});
/**
 * The actions wrap rather than run off the edge: under the title on a phone, and onto a second line
 * at the right from 768 when the title needs its floor (a record's header on a tablet: T3).
 */
export const screenHeaderActionsStyles = variants("flex flex-row flex-wrap items-center gap-2.5", {
  variants: {
    size: {
      title: "md:shrink md:justify-end",
      display: "md:shrink md:justify-end",
      hero: "lg:shrink lg:justify-end",
    },
  },
  defaultVariants: { size: "title" },
});
/** The way back in words over the title: 44 tall, as wide as its words. */
export const screenHeaderBackStyles =
  "min-h-touch flex-row items-center gap-2.5 self-start rounded active:opacity-80";
/** The title and a status chip read together: the chip follows the title, wrapping under a long one. */
export const screenHeaderTitleGroupStyles =
  "flex flex-1 flex-row flex-wrap items-center gap-x-3 gap-y-1";

/** The title's size per header size, on top of its Text variant. */
export const screenHeaderTitleStyles = variants("", {
  variants: {
    size: {
      title: "lg:text-6xl",
      display: "text-5.5xl md:text-6xl lg:text-6.5xl",
      hero: "text-5.5xl md:text-6.5xl xl:text-7xl",
    },
  },
  defaultVariants: { size: "title" },
});

/** From 768 the title keeps 224 however many actions sit beside it, so it never collapses to a letter a line. */
export const screenHeaderTextStyles = "flex flex-col md:min-w-56 md:flex-1";
/** The title takes the room; a trailing avatar, badge or action keeps its own size at the right. */
export const screenHeaderTitleRowStyles = "flex flex-row items-center justify-between gap-3";
/** The subtitle: 15 under the team's titles, 17 at a desk under the family's. */
export const screenHeaderSubtitleStyles = variants("mt-2 text-md", {
  variants: {
    size: { title: "", display: "lg:mt-3.5 lg:text-lg", hero: "lg:mt-3.5 lg:text-lg" },
  },
  defaultVariants: { size: "title" },
});
