import { View } from "react-native";

import { Card, cn, Icon, Row, StatusChip, Text, useLayoutAt } from "@ampm/ui";

import { DesignCover } from "@/features/designs/design-cover";
import { whatItIs } from "@/features/designs/design-look";
import { versionName } from "@/features/shown-versions/version.format";
import { weddingDesignHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import type { DesignCardProps } from "./design-card";
import { designChip, designLine, designSpoken } from "./designs.format";
import { ToAnswer } from "./to-answer";

/** How many notes the team left, for a card that has the room; nothing while there is none. */
function notesWords(count: number): string | null {
  if (count === 0) return null;
  return count === 1 ? "One note from the team" : `${count} notes from the team`;
}

function Words({ design }: Pick<DesignCardProps, "design">) {
  const now = new Date();
  const notes = notesWords(design.current?.noteCount ?? 0);
  return (
    <>
      <Row gap={3} align="start" justify="between" wrap>
        <Text variant="title" className="min-w-36 flex-1">
          {design.title}
        </Text>
        <StatusChip {...designChip(design, now)} />
      </Row>
      <Text weight="bold">{`${versionName(design)}. ${whatItIs(design)}`}</Text>
      {design.current?.summary ? <Text>{design.current.summary}</Text> : null}
      <Text tone="muted">{designLine(design, now)}</Text>
      <ToAnswer design={design} />
      {notes ? <Text tone="muted">{notes}</Text> : null}
    </>
  );
}

/**
 * The design the family has had longest, at the size it deserves (Admin-Designs): its picture beside what it is and
 * the day they have until. The whole card opens it.
 *
 *   <WaitingDesign projectId={wedding.id} design={waiting} />
 */
export function WaitingDesign({ projectId, design }: DesignCardProps) {
  const link = usePageLink();
  const isWide = useLayoutAt("lg");
  return (
    <Card
      padding="none"
      {...link(weddingDesignHref(projectId, design.id))}
      accessibilityLabel={designSpoken(design, new Date())}
      className={cn("md:rounded-3xl", isWide && "flex-row")}
      testID="design-waiting"
    >
      <DesignCover
        design={design}
        url={design.current?.cover?.webUrl}
        className={isWide ? "min-h-96 flex-1" : "h-56 w-full md:h-96"}
      />
      <View className={cn("gap-3.5 p-4.5 md:p-7", isWide && "w-96 shrink-0")}>
        <Words design={design} />
        <Row gap={2} className="mt-auto pt-2">
          <Text weight="bold" tone="accent">
            Open it
          </Text>
          <Icon name="arrow-right" tone="accent" size="sm" />
        </Row>
      </View>
    </Card>
  );
}
