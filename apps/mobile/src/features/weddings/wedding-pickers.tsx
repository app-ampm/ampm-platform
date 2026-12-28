import { useState } from "react";

import { useWeddingAccounts, WEDDING_ACCOUNT_SEARCH_MIN } from "@ampm/api-client";
import { useDebouncedValue } from "@ampm/ui";

import { HotelSearch } from "./hotel-search";
import { ChosenRecord, RecordSearch } from "./record-search";
import type { WeddingFieldsProps } from "./use-wedding-form";
import { withHotel, type NamedRecord } from "./wedding-form";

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
      noneFound="No client by that name. Their account must be open, and a Project Manager finds only the clients given to them."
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

/**
 * A new wedding's main hotel, from the active catalogue: in the chosen place, or anywhere while none is,
 * and then it says the place too. Once the wedding is made, its hotels are changed on its Hotels tab.
 *
 *   <WeddingHotelPicker {...form.fields} />
 */
export function WeddingHotelPicker(props: WeddingFieldsProps) {
  const { draft, patch, errors, fieldRef } = props;
  if (!draft.hotel) {
    return (
      <HotelSearch
        place={draft.destinationId}
        isOnlyThere
        onChoose={(hotel) => patch(withHotel(draft, hotel))}
        errorText={errors.primaryHotelId}
        inputRef={fieldRef("primaryHotelId")}
        testID={HOTEL_ID}
      />
    );
  }
  return (
    <ChosenRecord
      label="Hotel"
      name={draft.hotel.name}
      onChange={() => patch({ hotel: null })}
      testID={HOTEL_ID}
    />
  );
}
