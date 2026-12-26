import type { DayVendor, DayVendorChoice } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

/* Which of the wedding's vendors something of the day stands for, in a form. */

/** No vendor of the wedding: a choice like the others. */
export const NO_VENDOR = "none";

/** The wedding's vendors, the one chosen now though it is on the wedding no more, or none of them. */
export function vendorOptions(
  vendors: readonly DayVendorChoice[],
  now: DayVendor | null,
): readonly SelectOption<string>[] {
  const isGone = now !== null && !vendors.some(({ optionId }) => optionId === now.optionId);
  return [
    { value: NO_VENDOR, label: "No vendor" },
    ...vendors.map(({ optionId, name, category }) => ({
      value: optionId,
      label: name,
      description: category,
    })),
    ...(isGone ? [{ value: now.optionId, label: now.name }] : []),
  ];
}

export const chosenVendor = (vendor: string): string | null =>
  vendor === NO_VENDOR ? null : vendor;
