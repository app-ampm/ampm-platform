import type { ClientFunctionDetail } from "@ampm/core";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { guestWords } from "@/features/wedding-functions/functions.format";

/** The hotel it is in, or where to find a venue outside one. */
function whereFact({ venue }: ClientFunctionDetail): Pick<FactRow, "value" | "detail"> {
  if (!venue) return { value: "Venue to come" };
  return { value: venue.name, detail: venue.hotelName ?? venue.address ?? undefined };
}

function factsOf(fn: ClientFunctionDetail, hasGuests: boolean): readonly FactRow[] {
  const { guestEstimate, theme, dressCode } = fn;
  const guests = guestEstimate === null ? "Not known yet" : guestWords(guestEstimate);
  return [
    { key: "where", label: "Where", ...whereFact(fn) },
    ...(hasGuests ? [{ key: "guests", label: "Guests", value: guests }] : []),
    ...(theme ? [{ key: "theme", label: "Theme", value: theme }] : []),
    ...(dressCode ? [{ key: "dress", label: "What to wear", value: dressCode }] : []),
  ];
}

export interface FamilyFunctionDetailsProps {
  readonly fn: ClientFunctionDetail;
  /** For how many, where the page doesn't already say so beside the name. */
  readonly hasGuests?: boolean | undefined;
}

/**
 * Where a function is and how to come to it, in the colours of what it stands on: a paper card, or its own
 * sheet.
 *
 *   <FamilyFunctionDetails fn={fn} hasGuests />
 */
export function FamilyFunctionDetails({ fn, hasGuests = false }: FamilyFunctionDetailsProps) {
  return <FactRows items={factsOf(fn, hasGuests)} testID="family-function-details" />;
}
