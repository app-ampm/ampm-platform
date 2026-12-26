import { Fragment, useState, type ReactNode } from "react";

import type { FunctionCheckIns } from "@ampm/core";
import { Card, cn, Columns, ListItem, Stack, Text, useLayoutAt } from "@ampm/ui";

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

function FoundRow({ home, isOpen, onOpen }: RowProps) {
  return (
    <ListItem
      title={home.household.name}
      titleLines={2}
      subtitle={home.names.join(", ")}
      meta={foundLine(home)}
      onPress={onOpen}
      accessibilityLabel={foundSummary(home)}
      {...(isOpen ? CURRENT : {})}
      className={cn("border-2", isOpen ? "border-accent" : "border-transparent")}
      testID={`found-${home.household.id}`}
    />
  );
}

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

/**
 * The households a search found (board Team-FindGuest). The only one is open at once; of several, the one that is pressed: in
 * its place on a phone, beside the list at a desk.
 *
 *   <FoundList {...{ projectId, homes, canMark, door, canCheckIn }} />
 */
export function FoundList({ projectId, homes, children, ...may }: FoundListProps) {
  const isDesk = useLayoutAt("lg");
  const [pressed, setPressed] = useState<string | null>(null);
  const [only] = homes.length === 1 ? homes : [];
  const open = only ?? homes.find(({ household }) => household.id === pressed);
  const card = open ? (
    <FoundCard
      key={open.household.id}
      projectId={projectId}
      {...may}
      householdId={open.household.id}
      name={open.household.name}
    />
  ) : null;
  const rows = homes.map((home) => {
    const isOpen = home === open;
    if (isOpen && !isDesk) return <Fragment key={home.household.id}>{card}</Fragment>;
    const { id } = home.household;
    return <FoundRow key={id} {...{ home, isOpen }} onOpen={() => setPressed(id)} />;
  });
  const list = (
    <Stack gap={2.5} testID="found-list">
      {rows}
      {children}
    </Stack>
  );
  if (!isDesk) return list;
  return (
    <Columns ratios={[1, 1]} gap={4.5} align="start">
      {list}
      {card ?? (
        <Card tone="night">
          <Text tone="muted">Press one to see where they sleep and how they come.</Text>
        </Card>
      )}
    </Columns>
  );
}
