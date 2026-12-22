import { useState } from "react";

import { useStaffHotels } from "@ampm/api-client";
import { useDebouncedValue } from "@ampm/ui";

import { useDestinationOptions } from "@/features/sales/lead-pickers";

import { RecordSearch, type RecordSearchProps } from "./record-search";
import type { ChosenHotel } from "./wedding-form";

/** How many hotels the search offers at once; more words narrow it. */
const HOTELS_SHOWN = 6;
const NONE: readonly string[] = [];

export interface HotelSearchProps extends Pick<
  RecordSearchProps<ChosenHotel>,
  "errorText" | "inputRef" | "required" | "testID"
> {
  /** The wedding's place, whose hotels are offered before anything is typed. */
  readonly place: string | null;
  /** Whether only that place's hotels are found, whatever is typed; else a word finds one anywhere. */
  readonly isOnlyThere?: boolean | undefined;
  /** The hotels already chosen, which are not offered again. */
  readonly except?: readonly string[] | undefined;
  readonly onChoose: (hotel: ChosenHotel) => void;
}

interface NothingFound {
  readonly hasWords: boolean;
  readonly isOnlyThere: boolean;
  /** The first match before the hotels already chosen were left out. */
  readonly there: { readonly name: string } | undefined;
}

/** Why there is nothing to choose, and what to do about it. */
function noneFound({ hasWords, isOnlyThere, there }: NothingFound): string {
  if (isOnlyThere) return "No such hotel in this place.";
  if (!hasWords) return "No more hotels in this place. Find one elsewhere by its name.";
  return there ? `${there.name} is on this wedding already.` : "No hotel by that name.";
}

/**
 * Finds a hotel in the active catalogue by name.
 *
 *   <HotelSearch place={destinationId} onChoose={setHotel} testID="wedding-hotel" />
 */
export function HotelSearch(props: HotelSearchProps) {
  const { place, isOnlyThere = false, except = NONE, onChoose, ...field } = props;
  const [words, setWords] = useState("");
  const settled = useDebouncedValue(words.trim());
  const within = isOnlyThere || settled === "" ? place : null;
  const hotels = useStaffHotels({
    status: "active",
    limit: HOTELS_SHOWN + except.length,
    ...(settled ? { q: settled } : {}),
    ...(within ? { destinationId: within } : {}),
  });
  const places = useDestinationOptions();
  const isAnswered = !hotels.isPending && !hotels.isError;
  const withPlace = ({ name, destinationId }: ChosenHotel): string =>
    [name, places.find(({ value }) => value === destinationId)?.label].filter(Boolean).join(", ");
  const found = hotels.items
    .filter(({ id }) => !except.includes(id))
    .slice(0, HOTELS_SHOWN)
    .map(({ id, name, destinationId }) => ({ id, name, destinationId }));
  return (
    <RecordSearch
      {...field}
      label="Hotel"
      placeholder="Find a hotel"
      words={words}
      onWords={setWords}
      // With neither a place nor a word, the first six of every hotel would mean nothing.
      found={isAnswered && (settled || within) ? found : undefined}
      labelOf={isOnlyThere ? undefined : withPlace}
      onChoose={onChoose}
      onRetry={hotels.isError ? hotels.refetch : undefined}
      noneFound={noneFound({
        hasWords: settled !== "",
        isOnlyThere: isOnlyThere && place !== null,
        there: hotels.items[0],
      })}
    />
  );
}
