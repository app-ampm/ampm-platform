import type { ClientFunction } from "@ampm/core";
import { ArchImage, Card, Icon, Row, Stack, Text } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";
import { functionStatus, guestWords } from "@/features/wedding-functions/functions.format";
import { usePageLink } from "@/navigation/use-page-link";

import { familyFunctionHref, functionSpoken, functionWhen } from "./family-function.format";

/** The board's arch (Portal-Home), and the size that keeps four beside each other from 1024. */
const ARCH = { width: 172, height: 182 } as const;

export interface FamilyFunctionCardProps {
  readonly projectId: string;
  readonly fn: ClientFunction;
}

/**
 * One function on a wide window's home (Portal-Home): its drawing in the arch, when and where, on a card in
 * its own colour that opens its page. It grows to the height of its row in a Grid.
 *
 *   <FamilyFunctionCard projectId={wedding.id} fn={sangeet} />
 */
export function FamilyFunctionCard({ projectId, fn }: FamilyFunctionCardProps) {
  const link = usePageLink();
  const { tone, scene } = functionLook(fn.type);
  const { label, icon } = functionStatus(fn.status);
  const guests = fn.guestEstimate === null ? null : guestWords(fn.guestEstimate);
  return (
    <Card
      tone={tone}
      className="grow gap-4 p-5 md:p-6"
      {...link(familyFunctionHref(projectId, fn.id))}
      accessibilityLabel={[functionSpoken(fn), guests].filter(Boolean).join(", ")}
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
