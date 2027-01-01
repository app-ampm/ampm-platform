import { cn } from "@ampm/ui/styles";

/** Layout classes of the enquiry's page (PUB-06, AsContact) and of the forms like it. */

/** The ivory form and what stands beside it: two parts to one at a desk, one over the other below that. */
export const formLayoutStyles = "flex flex-col lg:flex-row";

/** The ivory the form stands on, from the window's edge. */
export const formGroundStyles = "on-ivory bg-surface text-primary lg:w-2/3";

/** The form on it, in line with the page above and below on a wide window. */
export const formColumnStyles = cn(
  "flex w-full flex-col gap-7 px-5 py-12 md:gap-11 md:px-10 md:py-16",
  "lg:ml-auto lg:max-w-two-thirds xl:px-18 xl:py-20",
);

/** What stands beside it, on the page's own dark. */
export const formAsideStyles = "bg-surface-elevated lg:w-1/3";

/** The words of it, a third of the page's column at the widest. */
export const formAsideColumnStyles =
  "flex w-full flex-col gap-9 px-5 py-12 md:px-10 md:py-16 lg:max-w-form xl:px-12 xl:py-20";

/** The fields' grid: two columns from a tablet. */
export const formGridStyles = "grid grid-cols-1 gap-7 md:grid-cols-2 md:gap-x-10 md:gap-y-8";

/** A field across the whole grid (destination, dates, notes). */
export const fullRowStyles = "md:col-span-2";
