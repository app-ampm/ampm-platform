import type { Href } from "expo-router";

import {
  Card,
  FunctionMark,
  functionLook,
  Row,
  Stack,
  StatusChip,
  Text,
  useLargeText,
} from "@ampm/ui";

import type { Chip } from "@/features/shown-versions/version.format";
import { usePageLink } from "@/navigation/use-page-link";

import { functionWords, type ServedAt } from "./menu-look";

export interface MenuTileProps {
  readonly title: string;
  /** The function it is for. */
  readonly servedAt: ServedAt & { readonly typeKey: string };
  readonly chip: Chip;
  /** How much is on it, and for how many: "14 dishes, 251 coming". */
  readonly size: string | null;
  /** Where it stands, in a sentence. */
  readonly line: string;
  readonly href: Href;
  /** All of it as a screen reader says it, once. */
  readonly spoken: string;
  readonly testID: string;
}

/**
 * One menu on a card of paper, in the team's list and in the family's: the function it is for in that function's
 * colour, how much is on it, and where its version stands. The whole card opens it.
 *
 *   <MenuTile title="Wedding dinner" servedAt={menu.function} chip={chip} size="14 dishes" line="…" href={href} … />
 */
export function MenuTile(props: MenuTileProps) {
  const { title, servedAt, chip, size, line, href, spoken, testID } = props;
  const link = usePageLink();
  // Large text runs on instead of being cut.
  const lines = useLargeText() ? undefined : 3;
  return (
    <Card
      tone="paper"
      {...link(href)}
      accessibilityLabel={spoken}
      className="grow gap-3 rounded-2xl p-5"
      testID={testID}
    >
      <Row gap={3.5} align="start">
        <FunctionMark of={functionLook({ key: servedAt.typeKey }).colour} size="lg" />
        <Stack gap={1} className="min-w-0 flex-1">
          <Text variant="heading" className="text-xl md:text-2xl">
            {title}
          </Text>
          <Text tone="muted">{functionWords(servedAt)}</Text>
        </Stack>
      </Row>
      <Row>
        <StatusChip {...chip} wraps />
      </Row>
      {size ? <Text weight="bold">{size}</Text> : null}
      <Text tone="muted" numberOfLines={lines}>
        {line}
      </Text>
    </Card>
  );
}
