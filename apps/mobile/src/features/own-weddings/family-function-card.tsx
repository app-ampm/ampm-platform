import type { ClientFunction } from "@ampm/core";
import { ArchImage, Card, Icon, Row, Stack, Text } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";
import { functionStatus, guestWords } from "@/features/wedding-functions/functions.format";

import { functionSpoken, functionWhen } from "./own-wedding.format";

/** The board's arch (Portal-Home), and the size that keeps four beside each other from 1024. */
const ARCH = { width: 172, height: 182 } as const;

/**
 * One function on a wide window's home (Portal-Home): its drawing in the arch, when and where, on a card in
 * its own colour. It grows to the height of its row in a Grid.
 */
export function FamilyFunctionCard({ fn }: { readonly fn: ClientFunction }) {
  const { tone, scene } = functionLook(fn.type);
  const { label, icon } = functionStatus(fn.status);
  const guests = fn.guestEstimate === null ? null : guestWords(fn.guestEstimate);
  return (
    <Card
      tone={tone}
      className="grow gap-4 p-5 md:p-6"
      accessible
      accessibilityLabel={[functionSpoken(fn), guests, label].filter(Boolean).join(", ")}
      testID={`family-function-${fn.id}`}
    >
      <ArchImage scene={scene} edge="pearl" className="self-center" {...ARCH} />
      <Stack gap={1}>
        <Text variant="heading" className="text-3xl">
          {fn.name}
        </Text>
        <Text weight="bold">{functionWhen(fn)}</Text>
        <Text>{fn.venue?.name ?? "Venue to come"}</Text>
      </Stack>
      <Row gap={3} justify="between" wrap className="mt-auto">
        <Row gap={2}>
          <Icon name={icon} size="sm" />
          <Text weight="bold">{label}</Text>
        </Row>
        {guests ? <Text weight="semibold">{guests}</Text> : null}
      </Row>
    </Card>
  );
}
