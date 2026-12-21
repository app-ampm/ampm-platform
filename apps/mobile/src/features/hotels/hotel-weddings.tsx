import { figureText, type WeddingReferenceClientItem } from "@ampm/core";
import { Row, Stack, Text } from "@ampm/ui";

/** Earlier weddings at the hotel, shown only with the family's consent (GP-20). */
export function HotelWeddings({
  references,
}: {
  readonly references: readonly WeddingReferenceClientItem[];
}) {
  return (
    <Stack gap={3} testID="hotel-weddings">
      <Text tone="muted" className="text-md">
        Shown with each family’s permission.
      </Text>
      <Stack gap={0}>
        {references.map((reference) => (
          <Row
            key={reference.id}
            gap={3}
            justify="between"
            align="center"
            className="border-t border-subtle py-3.5"
          >
            <Stack gap={1} className="flex-1">
              <Text weight="bold">{`Wedding in ${reference.eventYear}`}</Text>
              {reference.descriptionClient ? (
                <Text tone="muted" className="text-md">
                  {reference.descriptionClient}
                </Text>
              ) : null}
            </Stack>
            {reference.guestCount === null ? null : (
              <Text weight="extrabold">{`${figureText(reference.guestCount)} guests`}</Text>
            )}
          </Row>
        ))}
      </Stack>
    </Stack>
  );
}
