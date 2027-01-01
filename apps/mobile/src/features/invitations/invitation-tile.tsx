import type { Href } from "expo-router";
import { View } from "react-native";

import { Card, Row, Text, useLargeText } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { DesignCover } from "@/features/designs/design-cover";
import type { Chip } from "@/features/shown-versions/version.format";
import { usePageLink } from "@/navigation/use-page-link";

import { lookOf } from "./invitation-look";

export interface InvitationTileProps {
  readonly title: string;
  /** Its first picture; null shows its title instead. */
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
 * One invitation on a panel, as a wedding's functions and designs stand (AFuncsTeam): its picture, its name with where it
 * is with the family, and what it is. The whole of it opens the invitation's page.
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
      padding="none"
      {...link(href)}
      accessibilityLabel={spoken}
      className="grow overflow-hidden"
      testID={testID}
    >
      <DesignCover design={lookOf({ title })} url={picture} className="h-52 w-full lg:h-64" />
      <View className="gap-3 p-5 lg:px-7 lg:py-6">
        <Row gap={3} justify="between" align="center" wrap>
          <Text variant="heading" accessibilityRole="none" className="min-w-0 shrink">
            {title}
          </Text>
          <StatusMark label={chip.label} tone={chip.tone} />
        </Row>
        <View className="gap-1">
          <Text className="text-md">{about}</Text>
          <Text tone="muted" numberOfLines={lines} className="text-md">
            {line}
          </Text>
        </View>
      </View>
    </Card>
  );
}
