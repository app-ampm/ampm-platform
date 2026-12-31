import { cn } from "@ampm/ui/styles";

/** Layout classes of the enquiry's page (PUB-06, AsContact) and of the forms like it. */

/** The ivory form and what stands beside it: two parts to one at a desk, one over the other below that. */
export const formLayoutStyles = "flex flex-col lg:flex-row";

/** The ivory the form stands on, from the window's edge. */
export const formGroundStyles = cn(
  "on-paper flex flex-col gap-7 bg-surface px-5 py-12 text-primary",
  "md:gap-11 md:px-10 md:py-16 lg:w-2/3 xl:px-18 xl:py-20",
);

/** What stands beside it, on the page's own dark. */
export const formAsideStyles =
  "flex flex-col gap-9 bg-surface-elevated px-5 py-12 md:px-10 md:py-16 lg:w-1/3 xl:px-12 xl:py-20";

/** The fields' grid: two columns from a tablet. */
export const formGridStyles = "grid grid-cols-1 gap-7 md:grid-cols-2 md:gap-x-10 md:gap-y-8";

/** A field across the whole grid (destination, dates, notes). */
export const fullRowStyles = "md:col-span-2";
