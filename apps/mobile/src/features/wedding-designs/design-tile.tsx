import { View } from "react-native";

import type { DesignListItem } from "@ampm/core";
import { Card, Row, Text, useLargeText } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { WaitingWords } from "@/components/waiting-words";
import { DesignCover } from "@/features/designs/design-cover";
import { whatItIs } from "@/features/designs/design-look";
import { versionName } from "@/features/shown-versions/version.format";
import { weddingDesignHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import {
  designChip,
  designLine,
  designSpoken,
  notesWords,
  unansweredWords,
} from "./designs.format";

export interface DesignTileProps {
  readonly projectId: string;
  readonly design: DesignListItem;
}

/** What it is, what is said of it, and what waits for somebody here (D-337). */
function Words({ design }: Pick<DesignTileProps, "design">) {
  const now = new Date();
  // Large text runs on instead of being cut.
  const lines = useLargeText() ? undefined : 3;
  const toAnswer = unansweredWords(design);
  const notes = notesWords(design);
  return (
    <>
      <View className="gap-1">
        <Text className="text-md">{`${versionName(design)}. ${whatItIs(design)}`}</Text>
        <Text tone="muted" numberOfLines={lines} className="text-md">
          {designLine(design, now)}
        </Text>
        {notes ? (
          <Text tone="muted" className="text-sm">
            {notes}
          </Text>
        ) : null}
      </View>
      {toAnswer ? (
        <View testID={`design-to-answer-${design.id}`}>
          <WaitingWords>{toAnswer}</WaitingWords>
        </View>
      ) : null}
    </>
  );
}

/**
 * One design of a wedding on a panel, as its functions stand (AFuncsTeam): its picture, its name with where it is with
 * the family, which version of what it is, and what waits for an answer. The whole of it opens the design's page.
 *
 *   <DesignTile projectId={wedding.id} design={design} />
 */
export function DesignTile({ projectId, design }: DesignTileProps) {
  const link = usePageLink();
  const now = new Date();
  const { label, tone } = designChip(design, now);
  return (
    <Card
      padding="none"
      {...link(weddingDesignHref(projectId, design.id))}
      accessibilityLabel={designSpoken(design, now)}
      className="grow overflow-hidden"
      testID={`design-${design.id}`}
    >
      <DesignCover
        design={design}
        url={design.current?.cover?.webUrl}
        className="h-52 w-full lg:h-64"
      />
      <View className="gap-3 p-5 lg:px-7 lg:py-6">
        <Row gap={3} justify="between" align="center" wrap>
          <Text variant="heading" accessibilityRole="none" className="min-w-0 shrink">
            {design.title}
          </Text>
          <StatusMark label={label} tone={tone} />
        </Row>
        <Words design={design} />
      </View>
    </Card>
  );
}
