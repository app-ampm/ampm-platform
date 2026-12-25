import type { GuestCounts, GuestSide } from "@ampm/core";
import { FilterChip } from "@ampm/ui";

import { countOfSide, SIDE_WORDS } from "./guests.format";

/** Always there, since a wedding has them; the other two only once somebody is on them. */
const ALWAYS: readonly GuestSide[] = ["bride", "groom"];

export interface GuestSideChipsProps {
  readonly counts: GuestCounts | undefined;
  /** Null for everyone. */
  readonly side: GuestSide | null;
  readonly onSide: (side: GuestSide | null) => void;
}

/**
 * Everyone, and each side with how many are on it (Admin-Guests).
 *
 *   <GuestSideChips counts={counts} side={side} onSide={setSide} />
 */
export function GuestSideChips({ counts, side, onSide }: GuestSideChipsProps) {
  const sides = (Object.keys(SIDE_WORDS) as GuestSide[]).filter(
    (each) => ALWAYS.includes(each) || each === side || countOfSide(counts, each),
  );
  return (
    <>
      <FilterChip
        label="Everyone"
        count={counts?.guests}
        selected={side === null}
        onPress={() => onSide(null)}
        testID="guests-side-everyone"
      />
      {sides.map((each) => (
        <FilterChip
          key={each}
          label={SIDE_WORDS[each].long}
          count={countOfSide(counts, each)}
          selected={side === each}
          onPress={() => onSide(each)}
          testID={`guests-side-${each}`}
        />
      ))}
    </>
  );
}
