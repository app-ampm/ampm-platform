import { cn } from "@ampm/ui/styles";

/** Layout classes the pages with a form beside their heading share (PUB-06, AUTH-04). */

/** The words and the card: side by side from a desk, one over the other below that. */
export const formLayoutStyles =
  "flex flex-col gap-6.5 md:gap-14 lg:flex-row lg:items-start xl:gap-16";

/** The words' side: what the card leaves them, and five parts in twelve from 1280. */
export const formIntroStyles = "lg:min-w-0 lg:flex-1 lg:pt-2 xl:w-5/12 xl:flex-none";

/** The paper card: almost edge to edge on a phone, half the column at a desk, the larger half from 1280. */
export const formCardStyles = cn(
  "on-paper -mx-2.5 flex flex-col gap-5.5 rounded-2xl bg-surface px-5 py-6.5",
  "md:mx-0 md:gap-6 md:rounded-3xl md:p-11 lg:w-1/2 lg:shrink-0 xl:w-auto xl:min-w-0 xl:flex-1 xl:p-12",
);

/** The fields' grid: two columns on a tablet and from 1280; one where the card is narrower. */
export const formGridStyles =
  "grid grid-cols-1 gap-5.5 md:grid-cols-2 md:gap-x-4.5 md:gap-y-6 lg:grid-cols-1 xl:grid-cols-2";

/** A field across the whole grid (destination, dates, notes), whatever its column count. */
export const fullRowStyles = "md:col-span-2 lg:col-span-1 xl:col-span-2";
