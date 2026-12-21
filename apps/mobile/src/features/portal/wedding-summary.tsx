import { useWeddingDetails } from "@ampm/api-client";
import { formatDayRange, type WeddingDetailsView } from "@ampm/core";
import { Card, Link, Stack, Text } from "@ampm/ui";

const REACH: Record<NonNullable<WeddingDetailsView["contactPreference"]>, string> = {
  whatsapp: "WhatsApp",
  phone: "phone",
  email: "email",
};

function when(details: WeddingDetailsView): string {
  const { tentativeDateFrom: from, tentativeDateTo: to } = details;
  if (!from) return "Dates to be decided";
  return formatDayRange(from, to ?? from);
}

/**
 * The client's confirmed wedding details at a glance (CP-11, D-218), with the way to change them.
 * Nothing until they are confirmed: before that the step itself is on the page.
 */
export function WeddingSummary({ className }: { readonly className?: string | undefined }) {
  const details = useWeddingDetails().data;
  if (!details || details.confirmedAt === null) return null;
  const couple = [details.brideName, details.groomName].filter(Boolean).join(" & ");
  return (
    <Card className={className} testID="wedding-summary">
      <Stack gap={2}>
        <Text variant="eyebrow" tone="body">
          Your wedding
        </Text>
        <Text variant="heading">{couple}</Text>
        <Text tone="body">{details.preferredLocations ?? ""}</Text>
        <Text tone="body">{when(details)}</Text>
        {details.contactPreference ? (
          <Text tone="muted">{`We'll reach you by ${REACH[details.contactPreference]}`}</Text>
        ) : null}
        <Link
          href="/portal/wedding/details"
          variant="standalone"
          textVariant="label"
          accessibilityLabel="Change your wedding details"
          testID="edit-wedding-link"
        >
          Change these details →
        </Link>
      </Stack>
    </Card>
  );
}
