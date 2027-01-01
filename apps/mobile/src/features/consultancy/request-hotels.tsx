import { useDestinations, useHotel, useSavedHotels } from "@ampm/api-client";
import { ASSISTANCE_REQUEST_MAX_HOTELS, type HotelView } from "@ampm/core";
import { Button, Checkbox, SegmentedControl, Select, Skeleton, Stack, Text } from "@ampm/ui";

import { RequestPart } from "./request-part";
import type { AssistanceRequestForm } from "./use-assistance-request";

const MODES = [
  { value: "hotels", label: "Hotels I’ve chosen" },
  { value: "choose", label: "Help me choose" },
] as const;

/** A chosen hotel that is not among the saved ones (it came from the hotel page or the compare table). */
function PickedHotel({
  hotelId,
  onToggle,
}: {
  readonly hotelId: string;
  readonly onToggle: () => void;
}) {
  const hotel = useHotel(hotelId);
  if (hotel.isPending) return <Skeleton className="h-11 w-full" />;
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

/** The saved hotels, each a checkbox; past the limit only a chosen one can be changed. */
function ShortlistChoices({
  hotels,
  chosen,
  form,
}: {
  readonly hotels: readonly HotelView[];
  readonly chosen: readonly string[];
  readonly form: AssistanceRequestForm;
}) {
  if (hotels.length === 0) return null;
  const full = chosen.length >= ASSISTANCE_REQUEST_MAX_HOTELS;
  return (
    <Stack gap={3}>
      <Text variant="label" tone="muted">
        From your saved hotels
      </Text>
      {hotels.map((hotel) => {
        const isChosen = chosen.includes(hotel.id);
        return (
          <Checkbox
            key={hotel.id}
            checked={isChosen}
            disabled={full && !isChosen}
            onCheckedChange={() => form.toggleHotel(hotel.id)}
            label={hotel.name}
            description={hotel.destination.name}
            testID={`request-hotel-${hotel.id}`}
          />
        );
      })}
    </Stack>
  );
}

/** What stands where no saved hotel does: that they didn't load, or that there are none yet. */
function NoSavedHotels({
  saved,
  isChosen,
}: {
  readonly saved: ReturnType<typeof useSavedHotels>;
  /** A hotel is chosen already, so there is something to ask about. */
  readonly isChosen: boolean;
}) {
  if (saved.items.length > 0) return null;
  // It stays while it is asked for again, so that the button keeps its place.
  if (saved.hasFailed && (saved.isError || saved.isPending))
    return (
      <Stack gap={1} testID="request-hotels-failed">
        <Text tone="muted">We couldn’t load your saved hotels.</Text>
        <Button
          variant="link"
          size="sm"
          className="self-start"
          loading={saved.isPending}
          onPress={saved.refetch}
        >
          Try again
        </Button>
      </Stack>
    );
  if (isChosen || saved.isPending) return null;
  return (
    <Text tone="muted">Save some hotels to ask about them here, or let AMPM help you choose.</Text>
  );
}

/** The chosen hotels, then the other saved ones to add; each one a checkbox. */
function HotelChoices({ form }: { readonly form: AssistanceRequestForm }) {
  const saved = useSavedHotels();
  const chosen = form.state.target.kind === "hotels" ? form.state.target.hotelIds : [];
  const shortlist = saved.items.map((item) => item.hotel);
  const elsewhere = chosen.filter((id) => !shortlist.some((hotel) => hotel.id === id));
  return (
    <Stack gap={3}>
      {elsewhere.map((id) => (
        <PickedHotel key={id} hotelId={id} onToggle={() => form.toggleHotel(id)} />
      ))}
      <ShortlistChoices hotels={shortlist} chosen={chosen} form={form} />
      <NoSavedHotels saved={saved} isChosen={chosen.length > 0} />
      <Text variant="caption" tone="muted">
        Up to {ASSISTANCE_REQUEST_MAX_HOTELS} hotels. Each one gets its own enquiry.
      </Text>
    </Stack>
  );
}

/** "No hotel yet": the destination AMPM's Hotel team helps choose in, over a chat. */
function DestinationChoice({ form }: { readonly form: AssistanceRequestForm }) {
  const destinations = useDestinations();
  const options = (destinations.data?.items ?? []).map((d) => ({ value: d.id, label: d.name }));
  const value = form.state.target.kind === "choose" ? form.state.target.destinationId : null;
  return (
    <Stack gap={3}>
      <Select
        label="Where is the wedding?"
        value={value}
        options={options}
        onChange={(destinationId) => form.setTarget({ kind: "choose", destinationId })}
        placeholder="Choose a destination"
        required
        testID="request-destination"
      />
      <Text tone="muted">
        Our hotel team suggests hotels in a chat with you, then asks the ones you like.
      </Text>
    </Stack>
  );
}

/** Which hotels to ask, or help choosing one: the first part of a request that did not start at a hotel. */
export function RequestHotels({ form }: { readonly form: AssistanceRequestForm }) {
  const mode = form.state.target.kind;
  const onMode = (next: string): void => {
    if (next === mode) return;
    form.setTarget(
      next === "choose"
        ? { kind: "choose", destinationId: null }
        : { kind: "hotels", hotelIds: [] },
    );
  };
  return (
    <RequestPart title="Which hotels?" isFirst testID="request-hotels">
      <SegmentedControl
        options={MODES}
        value={mode}
        onChange={onMode}
        fullWidth
        accessibilityLabel="Which hotels"
      />
      {mode === "hotels" ? <HotelChoices form={form} /> : <DestinationChoice form={form} />}
    </RequestPart>
  );
}
