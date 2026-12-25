import { Pressable, View } from "react-native";

import type { WeddingProjectSummary } from "@ampm/core";
import {
  ArchImage,
  cn,
  focusRingStyles,
  pagePress,
  pressableRowStyles,
  sceneFor,
  Stack,
  Text,
  type PageLink,
} from "@ampm/ui";

import { ListPart } from "@/components/list-part";
import { RowList } from "@/components/row-list";

import { WeddingCard, WeddingMarks } from "./wedding-cards";
import { startsIn, weddingRowSummary, whenAndWhere } from "./weddings.format";

interface RowProps {
  readonly wedding: WeddingProjectSummary;
  readonly isFirst: boolean;
  readonly link: PageLink;
}

function WeddingRow({ wedding, isFirst, link }: RowProps) {
  const now = new Date();
  return (
    <Pressable
      accessibilityLabel={weddingRowSummary(wedding, now)}
      {...pagePress(link)}
      className={cn(
        "flex-row items-center gap-3 py-3",
        !isFirst && "border-t border-subtle",
        pressableRowStyles,
        focusRingStyles,
      )}
      testID={`wedding-row-${wedding.id}`}
    >
      <ArchImage
        scene={sceneFor(wedding.destination?.name)}
        width={46}
        height={52}
        behind="surface"
      />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text weight="extrabold">{wedding.name}</Text>
        <Text tone="muted" className="text-sm">
          {whenAndWhere(wedding, now)}
        </Text>
        <WeddingMarks wedding={wedding} className="text-sm" />
      </View>
      <Text weight="semibold" className="text-sm tabular-nums">
        {startsIn(wedding, now)}
      </Text>
    </Pressable>
  );
}

export interface WeddingsPhoneListProps {
  /** The loaded weddings, in the order to look at them. */
  readonly weddings: readonly WeddingProjectSummary[];
  readonly linkTo: (projectId: string) => PageLink;
  /** Whether the first is the next wedding of all, and so has a picture of its own. */
  readonly hasNext: boolean;
}

/**
 * The weddings on a phone, in the team's new look: the next one with the drawing of its place, then a row each.
 *
 *   <WeddingsPhoneList weddings={weddings.items} linkTo={linkTo} hasNext />
 */
export function WeddingsPhoneList({ weddings, linkTo, hasNext }: WeddingsPhoneListProps) {
  const [next, ...others] = weddings;
  const rows = (its: readonly WeddingProjectSummary[]) => (
    <RowList>
      {its.map((wedding, index) => (
        <WeddingRow
          key={wedding.id}
          wedding={wedding}
          isFirst={index === 0}
          link={linkTo(wedding.id)}
        />
      ))}
    </RowList>
  );
  if (!hasNext || !next) return <View testID="weddings-rows">{rows(weddings)}</View>;
  return (
    <Stack gap={5} testID="weddings-rows">
      <WeddingCard wedding={next} isFirst link={linkTo(next.id)} />
      {others.length > 0 ? <ListPart title="After that">{rows(others)}</ListPart> : null}
    </Stack>
  );
}
