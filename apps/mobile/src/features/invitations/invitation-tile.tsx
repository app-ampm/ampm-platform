import type { Href } from "expo-router";
import { View } from "react-native";

import { Card, Row, StatusChip, Text, useLargeText } from "@ampm/ui";

import { DesignCover } from "@/features/designs/design-cover";
import type { Chip } from "@/features/shown-versions/version.format";
import { usePageLink } from "@/navigation/use-page-link";

import { lookOf } from "./invitation-look";

export interface InvitationTileProps {
  readonly title: string;
  /** Its first picture; null draws the cards instead. */
  readonly picture: string | null | undefined;
  /** What it is, and how it goes out: "Reminder. WhatsApp and printed cards." */
  readonly about: string;
  readonly chip: Chip;
  /** Where it stands, in a sentence. */
  readonly line: string;
  readonly href: Href;
  /** All of it as a screen reader says it, once. */
  readonly spoken: string;
  readonly testID: string;
}

/**
 * One invitation on deep peacock with its cards on it (Admin-Invitations): the team's list and the family's. The whole
 * card opens it.
 *
 *   <InvitationTile title="Invitation suite" picture={url} about="…" chip={chip} line="…" href={href} spoken="…" testID="…" />
 */
export function InvitationTile(props: InvitationTileProps) {
  const { title, picture, about, chip, line, href, spoken, testID } = props;
  const link = usePageLink();
  // Large text runs on instead of being cut.
  const lines = useLargeText() ? undefined : 3;
  return (
    <Card
      tone="peacock"
      padding="none"
      {...link(href)}
      accessibilityLabel={spoken}
      className="grow p-4 md:rounded-3xl md:p-5.5"
      testID={testID}
    >
      <DesignCover
        design={lookOf({ title })}
        url={picture}
        className="h-52 w-full overflow-hidden rounded-xl"
      />
      <View className="gap-2.5 pt-4">
        <Row gap={2.5} align="start" justify="between" wrap>
          <Text variant="heading" className="min-w-36 flex-1 text-xl md:text-2xl">
            {title}
          </Text>
          <StatusChip {...chip} wraps />
        </Row>
        <Text weight="semibold">{about}</Text>
        <Text tone="muted" numberOfLines={lines}>
          {line}
        </Text>
      </View>
    </Card>
  );
}
