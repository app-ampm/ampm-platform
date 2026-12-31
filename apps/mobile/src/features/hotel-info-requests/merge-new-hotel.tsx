import { useCreateDestination, useStaffDestinations } from "@ampm/api-client";
import type { HotelMergePreview, HotelReviewDraft } from "@ampm/core";
import { Button, FormArea, Input, Select, Stack, Text } from "@ampm/ui";

import { destinationOption } from "../hotels-admin/hotels-admin.format";
import { useDestinationPermissions } from "../hotels-admin/use-destination-permissions";
import { DraftText } from "./merge-draft-text";
import { hotelSaysPlace, newPlaceBody, newPlaceName } from "./merge-new-hotel.model";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import { withNewHotel } from "./merge-review.model";
import type { MergeTyping } from "./use-merge-review";

const COPY = MERGE_REVIEW_COPY;

export interface NewHotelFieldsProps {
  readonly preview: HotelMergePreview;
  /** The destination the request proposed, the new hotel's until the reviewer picks another; null for none. */
  readonly proposedDestinationId: string | null;
  readonly saving: boolean;
  /** Saves the review draft; `onSaved` once the server holds it. */
  readonly onDraft: (next: HotelReviewDraft, onSaved?: () => void) => void;
  /** What is typed and not saved yet, held by the page. */
  readonly typing: MergeTyping;
  readonly onType: (next: MergeTyping) => void;
}

interface AddPlaceProps extends Pick<
  NewHotelFieldsProps,
  "preview" | "saving" | "typing" | "onType"
> {
  /** The place was added: choose it for the new hotel. */
  readonly onAdded: (destinationId: string) => void;
}

/** The new place's name, starting as the hotel's city, and the button that adds it as a draft. */
function AddPlaceForm({ preview, saving, typing, onType, onAdded }: AddPlaceProps) {
  const create = useCreateDestination();
  const name = typing.place ?? "";
  const add = (): void =>
    create.mutate(newPlaceBody(preview, name), { onSuccess: (added) => onAdded(added.id) });
  return (
    <FormArea gap={2} testID="merge-add-place-form">
      <Input
        label={COPY.newPlaceLabel}
        helpText={COPY.newPlaceHelp}
        value={name}
        onChangeText={(place) => onType({ place })}
        errorText={create.isError ? COPY.newPlaceRefused : undefined}
        autoCapitalize="words"
        testID="merge-new-place-name"
      />
      <Button
        variant="secondary"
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
  const { preview, saving, typing, onType } = props;
  if (typing.place !== undefined) return <AddPlaceForm {...props} />;
  return (
    <Button
      variant="link"
      size="sm"
      onPress={() => onType({ place: newPlaceName(preview) })}
      disabled={saving}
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
 *   <NewHotelFields preview={preview} proposedDestinationId={null} saving={false} onDraft={save} typing={typing}
 *     onType={type} />
 */
export function NewHotelFields({
  preview,
  proposedDestinationId,
  saving,
  onDraft,
  typing,
  onType,
}: NewHotelFieldsProps) {
  const { canCreate } = useDestinationPermissions();
  const chosen = preview.draft.newHotel?.destinationId ?? proposedDestinationId;
  const choose = (destinationId: string): void =>
    onDraft(withNewHotel(preview.draft, { destinationId }));
  return (
    <Stack gap={3} testID="merge-new-hotel">
      <Text variant="subheading" aria-level={3}>
        {COPY.newHotelTitle}
      </Text>
      <PlaceSelect preview={preview} chosen={chosen} saving={saving} onChoose={choose} />
      {canCreate && chosen === null ? (
        <AddPlace {...{ preview, saving, typing, onType }} onAdded={choose} />
      ) : null}
      <DraftText
        label={COPY.slugLabel}
        helpText={COPY.slugHelp}
        stored={preview.draft.newHotel?.slug ?? ""}
        typed={typing.slug}
        onType={(slug) => onType({ slug })}
        disabled={saving}
        onSave={(slug) =>
          onDraft(withNewHotel(preview.draft, { slug: slug.trim() || null }), () =>
            onType({ slug: undefined }),
          )
        }
        testID="merge-slug"
      />
    </Stack>
  );
}
