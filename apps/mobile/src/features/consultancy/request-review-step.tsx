import { useAssistanceServices, useDestinations, useHotel } from "@ampm/api-client";
import { Stack, Text } from "@ampm/ui";

import { serviceNames } from "./assistance-request.form";
import type { AssistanceWizard } from "./use-assistance-request";

/** One labelled line of the review. */
function ReviewLine({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <Stack gap={1}>
      <Text variant="label" tone="muted">
        {label}
      </Text>
      <Text>{value}</Text>
    </Stack>
  );
}

function HotelName({ hotelId }: { readonly hotelId: string }) {
  const hotel = useHotel(hotelId);
  return <Text>{hotel.data?.name ?? "…"}</Text>;
}

/** Who the request is for: each hotel by name, or the destination AMPM helps choose in. */
function ReviewTarget({ wizard }: { readonly wizard: AssistanceWizard }) {
  const destinations = useDestinations();
  const { target } = wizard.state;
  if (target.kind === "choose") {
    const name = destinations.data?.items.find((d) => d.id === target.destinationId)?.name;
    return <ReviewLine label="Help me choose in" value={name ?? "…"} />;
  }
  return (
    <Stack gap={1}>
      <Text variant="label" tone="muted">
        {target.hotelIds.length === 1 ? "Hotel" : `Hotels (one request each)`}
      </Text>
      {target.hotelIds.map((id) => (
        <HotelName key={id} hotelId={id} />
      ))}
    </Stack>
  );
}

/** CP-07 step 4 (W5 slice 5c): everything the request says, read back before it is sent. */
export function RequestReviewStep({ wizard }: { readonly wizard: AssistanceWizard }) {
  const services = useAssistanceServices();
  const { draft } = wizard.state;
  const party = `About ${draft.guests} guests${draft.rooms.trim() ? `, ${draft.rooms.trim()} rooms` : ""}`;
  const dates = `${draft.dateFrom} to ${draft.dateTo}${draft.datesFlexible ? " (flexible)" : ""}`;
  const asked = serviceNames(wizard.state.services, services.data?.items ?? []);
  return (
    <Stack gap={4} testID="request-review">
      <ReviewTarget wizard={wizard} />
      <ReviewLine label="Dates" value={dates} />
      <ReviewLine label="Party" value={party} />
      {draft.functions.trim() ? (
        <ReviewLine label="Functions" value={draft.functions.trim()} />
      ) : null}
      <ReviewLine label="Help with" value={asked.join(", ")} />
      {draft.notes.trim() ? <ReviewLine label="Notes" value={draft.notes.trim()} /> : null}
    </Stack>
  );
}
