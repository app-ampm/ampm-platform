import { useDestinations, useHotel, useSavedHotels } from "@ampm/api-client";
import { ASSISTANCE_REQUEST_MAX_HOTELS, type HotelView } from "@ampm/core";
import { Checkbox, SegmentedControl, Select, Skeleton, Stack, Text } from "@ampm/ui";

import type { AssistanceWizard } from "./use-assistance-request";

const MODES = [
  { value: "hotels", label: "Hotels I've chosen" },
  { value: "choose", label: "Help me choose" },
] as const;

/** A chosen hotel that is not on the shortlist (it came from the hotel page or the compare table). */
function PickedHotel({
  hotelId,
  onToggle,
}: {
  readonly hotelId: string;
  readonly onToggle: () => void;
}) {
  const hotel = useHotel(hotelId);
  if (hotel.isPending) return <Skeleton className="h-11 w-full rounded-lg" />;
  return (
    <Checkbox
      checked
      onCheckedChange={onToggle}
      label={hotel.data?.name ?? "A hotel no longer listed"}
      description={hotel.data?.destination.name}
      testID={`request-hotel-${hotelId}`}
    />
  );
}

/** The shortlist's hotels, each a checkbox; past the limit only a chosen one can be changed. */
function ShortlistChoices({
  hotels,
  chosen,
  wizard,
}: {
  readonly hotels: readonly HotelView[];
  readonly chosen: readonly string[];
  readonly wizard: AssistanceWizard;
}) {
  if (hotels.length === 0) return null;
  const full = chosen.length >= ASSISTANCE_REQUEST_MAX_HOTELS;
  return (
    <Stack gap={3}>
      <Text variant="label" tone="muted">
        From your shortlist
      </Text>
      {hotels.map((hotel) => {
        const isChosen = chosen.includes(hotel.id);
        return (
          <Checkbox
            key={hotel.id}
            checked={isChosen}
            disabled={full && !isChosen}
            onCheckedChange={() => wizard.toggleHotel(hotel.id)}
            label={hotel.name}
            description={hotel.destination.name}
            testID={`request-hotel-${hotel.id}`}
          />
        );
      })}
    </Stack>
  );
}

/** The chosen hotels, then the rest of the shortlist to add; each one a checkbox. */
function HotelChoices({ wizard }: { readonly wizard: AssistanceWizard }) {
  const saved = useSavedHotels();
  const chosen = wizard.state.target.kind === "hotels" ? wizard.state.target.hotelIds : [];
  const shortlist = saved.items.map((item) => item.hotel);
  const elsewhere = chosen.filter((id) => !shortlist.some((hotel) => hotel.id === id));
  return (
    <Stack gap={3}>
      {elsewhere.map((id) => (
        <PickedHotel key={id} hotelId={id} onToggle={() => wizard.toggleHotel(id)} />
      ))}
      <ShortlistChoices hotels={shortlist} chosen={chosen} wizard={wizard} />
      {chosen.length === 0 && shortlist.length === 0 && !saved.isPending ? (
        <Text tone="muted">
          Save hotels to your shortlist to ask about them here, or let AMPM help you choose.
        </Text>
      ) : null}
      <Text variant="caption" tone="muted">
        Up to {ASSISTANCE_REQUEST_MAX_HOTELS} hotels; each becomes its own request.
      </Text>
    </Stack>
  );
}

/** "No hotel yet": the destination AMPM's Hotel team helps choose in, over a chat. */
function DestinationChoice({ wizard }: { readonly wizard: AssistanceWizard }) {
  const destinations = useDestinations();
  const options = (destinations.data?.items ?? []).map((d) => ({ value: d.id, label: d.name }));
  const value = wizard.state.target.kind === "choose" ? wizard.state.target.destinationId : null;
  return (
    <Stack gap={3}>
      <Select
        label="Where is the wedding?"
        value={value}
        options={options}
        onChange={(destinationId) => wizard.setTarget({ kind: "choose", destinationId })}
        placeholder="Choose a destination"
        required
        testID="request-destination"
      />
      <Text tone="muted">
        Our Hotel team will suggest hotels in a chat with you, then raise a request for each one you
        like.
      </Text>
    </Stack>
  );
}

/** CP-07 step 1: the hotels to ask about, or help choosing one (W5 slice 5c). */
export function RequestHotelsStep({ wizard }: { readonly wizard: AssistanceWizard }) {
  const mode = wizard.state.target.kind;
  const onMode = (next: string): void => {
    if (next === mode) return;
    wizard.setTarget(
      next === "choose"
        ? { kind: "choose", destinationId: null }
        : { kind: "hotels", hotelIds: [] },
    );
  };
  return (
    <Stack gap={4}>
      <SegmentedControl
        options={MODES}
        value={mode}
        onChange={onMode}
        fullWidth
        accessibilityLabel="Which hotels"
      />
      {mode === "hotels" ? <HotelChoices wizard={wizard} /> : <DestinationChoice wizard={wizard} />}
    </Stack>
  );
}
