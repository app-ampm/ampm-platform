import { useRemoveWeddingVenue } from "@ampm/api-client";
import type { ExternalVenue } from "@ampm/core";
import { Button, Input, Sheet, Stack } from "@ampm/ui";

import { ChangeStep } from "./change-step";
import { PlaceNotesField } from "./hotel-role-fields";
import { useLast } from "./use-last";
import { useSheetChange } from "./use-sheet-change";
import { useVenueForm, type VenueForm } from "./use-venue-form";
import { VENUE_FIELD_LABELS } from "./venue-form";

const TEXT_MAX = 255;
const LONG_TEXT_MAX = 10_000;

/** The venue itself: what it is called, where it is and how many it holds. */
function VenueFields({ draft, patch, errors, fieldRef }: VenueForm) {
  return (
    <>
      <Input
        label={VENUE_FIELD_LABELS.name}
        required
        placeholder="e.g. Ghat Side Lawn"
        value={draft.name}
        onChangeText={(name) => patch({ name })}
        errorText={errors.name}
        maxLength={TEXT_MAX}
        ref={fieldRef("name")}
        testID="venue-name"
      />
      <Input
        label="Where it is"
        value={draft.address}
        onChangeText={(address) => patch({ address })}
        multiline
        maxLength={LONG_TEXT_MAX}
        testID="venue-address"
      />
      <Input
        label={VENUE_FIELD_LABELS.capacity}
        placeholder="e.g. 400"
        value={draft.capacity}
        onChangeText={(capacity) => patch({ capacity })}
        keyboardType="number-pad"
        errorText={errors.capacity}
        ref={fieldRef("capacity")}
        testID="venue-capacity"
      />
    </>
  );
}

function ContactFields({ draft, patch, errors, fieldRef }: VenueForm) {
  return (
    <>
      <Input
        label="Who to ask for"
        value={draft.contactName}
        onChangeText={(contactName) => patch({ contactName })}
        maxLength={TEXT_MAX}
        autoCapitalize="words"
        testID="venue-contact-name"
      />
      <Input
        label={VENUE_FIELD_LABELS.contactPhone}
        value={draft.contactPhone}
        onChangeText={(contactPhone) => patch({ contactPhone })}
        helpText="Ten digits for an Indian number, or + and the country code"
        keyboardType="phone-pad"
        errorText={errors.contactPhone}
        maxLength={TEXT_MAX}
        ref={fieldRef("contactPhone")}
        testID="venue-contact-phone"
      />
    </>
  );
}

interface TakeOffProps {
  readonly projectId: string;
  readonly venue: ExternalVenue;
  readonly onClose: () => void;
}

function TakeOff({ projectId, venue, onClose }: TakeOffProps) {
  const remove = useRemoveWeddingVenue(projectId);
  const change = useSheetChange(onClose);
  return (
    <ChangeStep
      label="Take it off the wedding"
      what="Its details go with it."
      isDestructive
      isLoading={remove.isPending}
      onPress={() =>
        change(remove, venue.id, () => ({
          title: `${venue.name} is off this wedding`,
          tone: "success",
        }))
      }
      testID="venue-remove"
    />
  );
}

export interface VenueSheetProps {
  readonly projectId: string;
  /** What the sheet is open for: a venue to change, or `"new"`; null while it is closed. */
  readonly target: ExternalVenue | "new" | null;
  /** Whether the person may take a venue off again. */
  readonly canRemove: boolean;
  readonly onClose: () => void;
}

/**
 * Add a venue outside the wedding's hotels, or change or take off one that is there (D-311). Only its name
 * must be given.
 *
 *   <VenueSheet projectId={wedding.id} target={editing} canRemove={canChoose} onClose={close} />
 */
export function VenueSheet({ projectId, target, canRemove, onClose }: VenueSheetProps) {
  const shown = useLast(target);
  const venue = shown === "new" ? null : shown;
  const form = useVenueForm({ projectId, open: target !== null, venue, onClose });
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={venue ? venue.name : "Add a venue"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="venue-submit">
          {venue ? "Save" : "Add the venue"}
        </Button>
      }
      testID="venue"
    >
      <Stack gap={4}>
        <VenueFields {...form} />
        <ContactFields {...form} />
        <PlaceNotesField value={form.draft.notes} onChange={(notes) => form.patch({ notes })} />
        {venue && canRemove ? (
          <TakeOff projectId={projectId} venue={venue} onClose={onClose} />
        ) : null}
      </Stack>
    </Sheet>
  );
}
