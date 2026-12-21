import { useWeddingDetails } from "@ampm/api-client";
import { formatDayRange, type WeddingDetailsView } from "@ampm/core";
import { Card, Link, PhotoPlaceholder, Row, Stack, Text, sceneFor } from "@ampm/ui";

const REACH: Record<NonNullable<WeddingDetailsView["contactPreference"]>, string> = {
  whatsapp: "WhatsApp",
  phone: "phone",
  email: "email",
};

/** "12–14 Feb 2027, Udaipur or Jaipur": when and where, as far as they are known. */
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

export interface WeddingSummaryProps {
  /** A heading over it, on a desk's payment page: "1. Is this right?". */
  readonly title?: string | undefined;
  readonly className?: string | undefined;
}

/**
 * The client's confirmed wedding details at a glance (CP-11, D-218), with the way to change them.
 * Nothing until they are confirmed: before that the step itself is on the page.
 */
export function WeddingSummary({ title, className }: WeddingSummaryProps) {
  const details = useWeddingDetails().data;
  if (!details || details.confirmedAt === null) return null;
  return (
    <Card tone="paper" className={className} testID="wedding-summary">
      <Stack gap={4}>
        {title ? <Text variant="heading">{title}</Text> : null}
        <Row gap={3.5}>
          <PhotoPlaceholder
            scene={sceneFor(details.preferredLocations ?? "")}
            className="h-16 w-14 rounded md:h-18 md:w-20"
          />
          <Stack gap={1} className="flex-1">
            <Text variant="heading" className="text-xl md:text-2xl">
              {coupleNames(details)}
            </Text>
            <Text variant="bodySmall" tone="muted">
              {whenAndWhere(details)}
            </Text>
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
        </Row>
      </Stack>
    </Card>
  );
}
