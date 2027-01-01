import type { ClientFunctionDetail } from "@ampm/core";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { functionStatus, guestWords } from "@/features/wedding-functions/functions.format";

/** The hotel it is in, or where to find a venue outside one. */
function whereFact({ venue }: ClientFunctionDetail): Pick<FactRow, "value" | "detail"> {
  if (!venue) return { value: "Venue to come" };
  return { value: venue.name, detail: venue.hotelName ?? venue.address ?? undefined };
}

function factsOf(fn: ClientFunctionDetail): readonly FactRow[] {
  const { guestEstimate, theme, dressCode } = fn;
  const guests = guestEstimate === null ? "Not known yet" : guestWords(guestEstimate);
  return [
    { key: "where", label: "Where", ...whereFact(fn) },
    { key: "guests", label: "Guests", value: guests },
    ...(theme ? [{ key: "theme", label: "Theme", value: theme }] : []),
    ...(dressCode ? [{ key: "dress", label: "What to wear", value: dressCode }] : []),
    { key: "standing", label: "So far", value: functionStatus(fn).label },
  ];
}

/**
 * Where a function is, for how many, how to come to it, and whether it is going ahead (AFunction's "Good to know").
 *
 *   <FamilyFunctionDetails fn={fn} />
 */
export function FamilyFunctionDetails({ fn }: { readonly fn: ClientFunctionDetail }) {
  return <FactRows items={factsOf(fn)} testID="family-function-details" />;
}
