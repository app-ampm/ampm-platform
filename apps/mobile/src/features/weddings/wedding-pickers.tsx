import { useState } from "react";

import { useStaffHotels, useWeddingAccounts, WEDDING_ACCOUNT_SEARCH_MIN } from "@ampm/api-client";
import { useDebouncedValue } from "@ampm/ui";

import { ChosenRecord, RecordSearch } from "./record-search";
import type { WeddingFieldsProps } from "./use-wedding-form";
import { withHotel, type NamedRecord } from "./wedding-form";

/** How many hotels the search offers at once; more words narrow it. */
const HOTELS_SHOWN = 6;
const CLIENT_ID = "wedding-client";
const HOTEL_ID = "wedding-hotel";

export interface ClientPickerProps extends Pick<
  WeddingFieldsProps,
  "draft" | "errors" | "fieldRef"
> {
  readonly onClient: (client: NamedRecord | null) => void;
}

function ClientSearch({ errors, fieldRef, onClient }: Omit<ClientPickerProps, "draft">) {
  const [words, setWords] = useState("");
  const settled = useDebouncedValue(words.trim());
  const clients = useWeddingAccounts(settled);
  const isAsked = settled.length >= WEDDING_ACCOUNT_SEARCH_MIN;
  return (
    <RecordSearch
      label="Client"
      placeholder="Find a client by name"
      words={words}
      onWords={setWords}
      found={isAsked ? clients.data?.items : undefined}
      onChoose={({ id, name }) => onClient({ id, name })}
      onRetry={clients.isError ? () => void clients.refetch() : undefined}
      noneFound="No client by that name. Their account must be open first."
      helpText="Two letters are enough to start"
      errorText={errors.accountId}
      required
      inputRef={fieldRef("accountId")}
      testID={CLIENT_ID}
    />
  );
}

/**
 * Whose wedding it is, by name: asked from two letters on, so the page never lists every client.
 *
 *   <ClientPicker {...form.fields} onClient={form.onClient} />
 */
export function ClientPicker({ draft, ...search }: ClientPickerProps) {
  if (!draft.client) return <ClientSearch {...search} />;
  return (
    <ChosenRecord
      label="Client"
      name={draft.client.name}
      onChange={() => search.onClient(null)}
      testID={CLIENT_ID}
    />
  );
}

function HotelSearch({ draft, patch, errors, fieldRef }: WeddingFieldsProps) {
  const [words, setWords] = useState("");
  const settled = useDebouncedValue(words.trim());
  const place = draft.destinationId;
  const hotels = useStaffHotels({
    status: "active",
    limit: HOTELS_SHOWN,
    ...(settled ? { q: settled } : {}),
    ...(place ? { destinationId: place } : {}),
  });
  const isAnswered = !hotels.isPending && !hotels.isError;
  return (
    <RecordSearch
      label="Hotel"
      placeholder="Find a hotel"
      words={words}
      onWords={setWords}
      // With neither a place nor a word, the first six of every hotel would mean nothing.
      found={isAnswered && (settled || place) ? hotels.items.slice(0, HOTELS_SHOWN) : undefined}
      onChoose={({ id, name, destinationId }) =>
        patch(withHotel(draft, { id, name, destinationId }))
      }
      onRetry={hotels.isError ? hotels.refetch : undefined}
      noneFound={place ? "No such hotel in this place." : "No hotel by that name."}
      errorText={errors.primaryHotelId}
      inputRef={fieldRef("primaryHotelId")}
      testID={HOTEL_ID}
    />
  );
}

/**
 * The wedding's hotel, from the active catalogue: in the chosen place, or anywhere while none is, and
 * then it says the place too.
 *
 *   <WeddingHotelPicker {...form.fields} />
 */
export function WeddingHotelPicker(props: WeddingFieldsProps) {
  const { draft, patch } = props;
  if (!draft.hotel) return <HotelSearch {...props} />;
  return (
    <ChosenRecord
      label="Hotel"
      name={draft.hotel.name}
      onChange={() => patch({ hotel: null })}
      testID={HOTEL_ID}
    />
  );
}
