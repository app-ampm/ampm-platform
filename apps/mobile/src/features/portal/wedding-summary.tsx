import { useWeddingDetails } from "@ampm/api-client";
import { formatDayRange, type WeddingDetailsView } from "@ampm/core";
import { Card, Link, Photo, Stack, Text, placePhoto } from "@ampm/ui";

const REACH: Record<NonNullable<WeddingDetailsView["contactPreference"]>, string> = {
  whatsapp: "WhatsApp",
  phone: "phone",
  email: "email",
};

/** "12 to 14 February 2027, Udaipur or Jaipur": when and where, as far as they are known. */
export function whenAndWhere(details: WeddingDetailsView): string {
  const { tentativeDateFrom: from, tentativeDateTo: to, preferredLocations } = details;
  const when = from ? formatDayRange(from, to ?? from) : "Dates to be decided";
  return [when, preferredLocations].filter(Boolean).join(", ");
}

/** "Ananya & Kabir". */
export function coupleNames(
  details: Pick<WeddingDetailsView, "brideName" | "groomName">,
  joiner = " & ",
): string {
  return [details.brideName, details.groomName].filter(Boolean).join(joiner);
}

/**
 * The client's confirmed wedding details at a glance (CP-11, D-218), with the way to change them.
 * Nothing until they are confirmed: before that the step itself is on the page.
 */
export function WeddingSummary() {
  const details = useWeddingDetails().data;
  if (!details || details.confirmedAt === null) return null;
  return (
    <Card
      padding="none"
      className="flex-row items-center gap-4 p-5 md:px-8 md:py-7"
      testID="wedding-summary"
    >
      <Photo
        name={placePhoto(details.preferredLocations ?? "")}
        className="h-13 w-16 rounded md:h-15.5 md:w-21"
      />
      <Stack className="min-w-0 flex-1">
        <Text variant="subheading">{coupleNames(details) || "Your wedding"}</Text>
        <Text variant="bodySmall">{whenAndWhere(details)}</Text>
        {details.contactPreference ? (
          <Text variant="bodySmall" tone="muted">
            {`We’ll reach you by ${REACH[details.contactPreference]}`}
          </Text>
        ) : null}
      </Stack>
      <Link
        href="/portal/wedding/details"
        variant="standalone"
        accessibilityLabel="Edit your wedding details"
        testID="edit-wedding-link"
      >
        Edit
      </Link>
    </Card>
  );
}
