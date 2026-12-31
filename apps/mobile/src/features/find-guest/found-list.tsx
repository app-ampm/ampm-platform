import { useState, type ReactNode } from "react";
import { View } from "react-native";

import type { FunctionCheckIns } from "@ampm/core";
import { Card, ListItem, Section, Stack, Text, useLayoutAt } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { RowList } from "@/components/row-list";

import { FoundCard } from "./found-card";
import { foundLine, foundSummary } from "./find-guest.format";
import type { FoundHome } from "./found-homes";

interface RowProps {
  readonly home: FoundHome;
  /** The one that stands open beside the list. */
  readonly isOpen: boolean;
  readonly onOpen: () => void;
}

/** Screen readers hear the open one as the current one: selected natively, aria-current on the web. */
const CURRENT = { "aria-current": "true", accessibilityState: { selected: true } } as const;

/** One household that was found; a gold bar beside its rules marks the one that stands open. */
function FoundRow({ home, isOpen, onOpen }: RowProps) {
  return (
    <View className="border-t border-subtle">
      {isOpen ? <View className="absolute inset-y-2.5 -left-3 w-1 rounded-full bg-brand" /> : null}
      <ListItem
        tone="plain"
        title={home.household.name}
        titleLines={2}
        subtitle={[home.names.join(", "), foundLine(home)].join(". ")}
        subtitleLines={4}
        onPress={onOpen}
        showChevron
        accessibilityLabel={foundSummary(home)}
        {...(isOpen ? CURRENT : {})}
        className="border-t-0"
        testID={`found-${home.household.id}`}
      />
    </View>
  );
}

/** Beside several households of which none is open yet. */
const PressOne = () => (
  <Card padding="none" className="px-8 py-7">
    <Text className="text-md">Press one to see where they sleep and how they come.</Text>
  </Card>
);

export interface FoundListProps {
  readonly projectId: string;
  readonly homes: readonly FoundHome[];
  readonly canMark: boolean;
  /** Let them in at the function whose guests come now; none on any other day. */
  readonly door?: FunctionCheckIns | undefined;
  readonly canCheckIn: boolean;
  /** Under the last of them: the way to more. */
  readonly children?: ReactNode;
}

interface RowsProps {
  readonly homes: readonly FoundHome[];
  readonly open: FoundHome | undefined;
  /** What stands in the open one's place on a phone; at a desk its row stays, for the card is beside the list. */
  readonly inPlace: ReactNode;
  readonly onOpen: (householdId: string) => void;
}

const Rows = ({ homes, open, inPlace, onOpen }: RowsProps) => (
  <RowList>
    {homes.map((home) => {
      const { id } = home.household;
      if (home === open && inPlace) {
        return (
          <View key={id} className="pb-3.5">
            {inPlace}
          </View>
        );
      }
      return <FoundRow key={id} home={home} isOpen={home === open} onOpen={() => onOpen(id)} />;
    })}
  </RowList>
);

/**
 * The households a search found (ACheckIn). The only one is open at once; of several, the one that is pressed: in its
 * place on a phone, beside the list at a desk.
 *
 *   <FoundList {...{ projectId, homes, canMark, door, canCheckIn }} />
 */
export function FoundList({ projectId, homes, children, ...may }: FoundListProps) {
  const isDesk = useLayoutAt("lg");
  const [pressed, setPressed] = useState<string | null>(null);
  const [only] = homes.length === 1 ? homes : [];
  const open = only ?? homes.find(({ household }) => household.id === pressed);
  const { id, name } = open?.household ?? {};
  const card =
    id && name ? <FoundCard key={id} householdId={id} {...{ projectId, name, ...may }} /> : null;
  const isAlone = only !== undefined && !isDesk;
  const list = (
    <Section title="Found" testID="found-list">
      <Stack gap={4}>
        {isAlone ? (
          card
        ) : (
          <Rows {...{ homes, open }} inPlace={isDesk ? null : card} onOpen={setPressed} />
        )}
        {children}
      </Stack>
    </Section>
  );
  if (!isDesk) return list;
  return <PageColumns look="close" ratio={1.4} main={list} side={card ?? <PressOne />} />;
}
