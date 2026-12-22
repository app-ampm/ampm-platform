import { useHotels } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { Callout } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { canBrowseHotels } from "./portal.format";

/** Asked only for someone who may open hotels at all; nothing shows until there is one to look at. */
function OpenHotels() {
  const link = usePageLink();
  const { items } = useHotels();
  if (items.length === 0) return null;
  return (
    <Callout
      kind="indicative"
      title={
        items.length === 1
          ? "Your wedding’s hotel is open to you"
          : "Your wedding’s hotels are open to you"
      }
      action={{ label: items.length === 1 ? "Look at it" : "Look at them", ...link("/hotels") }}
      testID="wedding-hotels-callout"
    />
  );
}

/**
 * On the home of a client with no plan running, the way to the hotels AMPM put on their wedding, which
 * stay open without one (D-311).
 *
 *   <WeddingHotelsCallout me={me} />
 */
export function WeddingHotelsCallout({ me }: { readonly me: MeResponse }) {
  return canBrowseHotels(me) ? <OpenHotels /> : null;
}
