import type { WeddingFunction } from "@ampm/core";
import { Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { WaitingWords } from "@/components/waiting-words";

import { isTooSmall, placeWords } from "./functions.format";

/**
 * Where a function is (AFuncTeam): the hotel its venue is in, what it holds, and that this is too few for the guests
 * expected. Nothing while it has no venue.
 *
 *   <VenuePanel fn={fn} />
 */
export function VenuePanel({ fn }: { readonly fn: WeddingFunction }) {
  if (!fn.venue) return null;
  return (
    <Panel title={fn.venue.name} testID="function-venue">
      <Text className="text-md">{placeWords(fn.venue)}</Text>
      {isTooSmall(fn) ? <WaitingWords>Fewer than the guests expected</WaitingWords> : null}
    </Panel>
  );
}
