import { cardStyles, cn, textStyles } from "@ampm/ui/styles";

/*
 * The hotel form's few surfaces (AHotelForm, AHotelVenue). What is filled in stands straight on the page; a
 * panel is for what stands beside it, and the one ivory card for what the person does next.
 */

/** A quiet panel, a step lighter than the page. */
export const formPanelStyles = cn(cardStyles({ padding: "lg" }), "min-w-0");

/** The one ivory card of a page: how far the form has got, or what AMPM asks for. */
export const formIvoryStyles = cn(
  cardStyles({ tone: "ivory", padding: "none" }),
  "min-w-0 px-5 py-6 md:px-9 md:py-8",
);

/** The heading of a part of a page, 30 on a phone and 36 at a desk. */
export const partHeadingStyles = cn(textStyles({ variant: "heading" }), "lg:text-4xl");

/** One part of a page after another, straight on it: 34 between them on a phone, 48 at a desk. */
export const partStyles = "flex min-w-0 flex-col gap-5 md:gap-6";

/** A list ruled above each row and under the last. */
export const ruledListStyles = "flex min-w-0 flex-col border-b border-subtle";

/** A page's two columns at a desk, 1.4 to 1; one under the other below it. */
export const columnsStyles =
  "flex min-w-0 flex-col gap-9 md:gap-12 lg:grid lg:grid-cols-12 lg:gap-x-6";

/** The wide column, and the one at the side: 72 lie between them at 1440. */
export const mainColumnStyles = "flex min-w-0 flex-col gap-9 md:gap-12 lg:col-span-7 lg:pr-9";
export const sideColumnStyles = "flex min-w-0 flex-col gap-6 lg:col-span-5 lg:pl-3";
