import { useState } from "react";

import { useCreateDestination, useStaffDestinations } from "@ampm/api-client";
import type { HotelMergePreview, HotelReviewDraft } from "@ampm/core";
import { Button, FormArea, Input, Select, Stack, Text } from "@ampm/ui";

import { destinationOption } from "../hotels-admin/hotels-admin.format";
import { useDestinationPermissions } from "../hotels-admin/use-destination-permissions";
import { DraftText } from "./merge-draft-text";
import { hotelSaysPlace, newPlaceBody, newPlaceName } from "./merge-new-hotel.model";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import { withNewHotel } from "./merge-review.model";

const COPY = MERGE_REVIEW_COPY;

export interface NewHotelFieldsProps {
  readonly preview: HotelMergePreview;
  /** The destination the request proposed, the new hotel's until the reviewer picks another; null for none. */
  readonly proposedDestinationId: string | null;
  readonly saving: boolean;
  readonly onDraft: (next: HotelReviewDraft) => void;
}

interface AddPlaceProps {
  readonly preview: HotelMergePreview;
  readonly saving: boolean;
  /** The place was added: choose it for the new hotel. */
  readonly onAdded: (destinationId: string) => void;
}

/** The new place's name, starting as the hotel's city, and the button that adds it as a draft. */
function AddPlaceForm({ preview, saving, onAdded }: AddPlaceProps) {
  const create = useCreateDestination();
  const [name, setName] = useState(() => newPlaceName(preview));
  const add = (): void =>
    create.mutate(newPlaceBody(preview, name), { onSuccess: (added) => onAdded(added.id) });
  return (
    <FormArea gap={2} testID="merge-add-place-form">
      <Input
        label={COPY.newPlaceLabel}
        helpText={COPY.newPlaceHelp}
        value={name}
        onChangeText={setName}
        errorText={create.isError ? COPY.newPlaceRefused : undefined}
        autoCapitalize="words"
        testID="merge-new-place-name"
      />
      <Button
        size="sm"
        onPress={add}
        loading={create.isPending}
        disabled={saving || name.trim() === ""}
        testID="merge-new-place-submit"
      >
        {COPY.addPlaceSubmit}
      </Button>
    </FormArea>
  );
}

/**
 * Add the hotel's city as a new place and choose it (D-281): for a role that may add destinations, when
 * the place is not in the list yet. Opened by a button, so a reviewer who finds it in the list never sees
 * the form.
 */
function AddPlace(props: AddPlaceProps) {
  const [isOpen, setOpen] = useState(false);
  if (isOpen) return <AddPlaceForm {...props} />;
  return (
    <Button
      variant="ghost"
      size="sm"
      onPress={() => setOpen(true)}
      disabled={props.saving}
      testID="merge-add-place"
    >
      {COPY.addPlace}
    </Button>
  );
}

/** The place picker, with what the hotel said of where it is beneath it. */
function PlaceSelect({
  preview,
  chosen,
  saving,
  onChoose,
}: {
  readonly preview: HotelMergePreview;
  readonly chosen: string | null;
  readonly saving: boolean;
  readonly onChoose: (destinationId: string) => void;
}) {
  const destinations = useStaffDestinations();
  const said = hotelSaysPlace(preview);
  return (
    <Select
      label={COPY.destinationLabel}
      value={chosen}
      options={(destinations.data ?? []).map((entry) => ({
        value: entry.id,
        label: destinationOption(entry),
      }))}
      onChange={onChoose}
      placeholder={COPY.destinationPlaceholder}
      helpText={said === null ? undefined : COPY.hotelSays(said)}
      disabled={saving}
      searchable
      testID="merge-destination"
    />
  );
}

/**
 * A new hotel's place and web address, both checked again at Apply. The place is chosen here when the
 * invite named none (D-281): the hotel's own city and state are shown beneath it, and a role that may add
 * destinations can add that city as a new place.
 *
 *   <NewHotelFields preview={preview} proposedDestinationId={null} saving={false} onDraft={save} />
 */
export function NewHotelFields({
  preview,
  proposedDestinationId,
  saving,
  onDraft,
}: NewHotelFieldsProps) {
  const { canCreate } = useDestinationPermissions();
  const chosen = preview.draft.newHotel?.destinationId ?? proposedDestinationId;
  const choose = (destinationId: string): void =>
    onDraft(withNewHotel(preview.draft, { destinationId }));
  return (
    <Stack gap={3} testID="merge-new-hotel">
      <Text variant="label">{COPY.newHotelTitle}</Text>
      <PlaceSelect preview={preview} chosen={chosen} saving={saving} onChoose={choose} />
      {canCreate && chosen === null ? (
        <AddPlace preview={preview} saving={saving} onAdded={choose} />
      ) : null}
      <DraftText
        label={COPY.slugLabel}
        helpText={COPY.slugHelp}
        stored={preview.draft.newHotel?.slug ?? ""}
        disabled={saving}
        onSave={(slug) => onDraft(withNewHotel(preview.draft, { slug: slug.trim() || null }))}
        testID="merge-slug"
      />
    </Stack>
  );
}
