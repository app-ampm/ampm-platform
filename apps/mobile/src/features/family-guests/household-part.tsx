import type { ReactNode } from "react";

import { ListItem, Row, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { StatusMark, type StatusMarkProps } from "@/components/status-mark";

/** Where a household stands with one thing: "They have a room", "Not said yet". */
export type HouseholdStanding = StatusMarkProps;

/** One line of a part: a room, a journey, or somebody and what they said. */
export interface HouseholdRow {
  readonly key: string;
  readonly title: string;
  readonly line: string;
}

/**
 * What a part of a household's sheet holds, ruled: each line read out as one.
 *
 *   <HouseholdRows rows={householdRoomRows(data.rooms)} />
 */
export function HouseholdRows({ rows }: { readonly rows: readonly HouseholdRow[] }) {
  if (rows.length === 0) return null;
  return (
    <RowList>
      {rows.map(({ key, title, line }) => (
        <ListItem
          key={key}
          tone="plain"
          title={title}
          titleLines={2}
          subtitle={line}
          subtitleLines={4}
          accessible
          accessibilityLabel={`${title}: ${line}`}
          testID={`household-row-${key}`}
        />
      ))}
    </RowList>
  );
}

export interface HouseholdPartProps {
  readonly title: string;
  readonly standing?: HouseholdStanding | null | undefined;
  readonly children?: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * One part of a household's sheet: who is in it, where they sleep, how they travel (AHousehold).
 *
 *   <HouseholdPart title="Where they sleep" standing={ROOM_STANDINGS[data.standing]}>…</HouseholdPart>
 */
export function HouseholdPart({ title, standing, children, testID }: HouseholdPartProps) {
  return (
    <Stack gap={3} testID={testID}>
      <Row gap={3} justify="between" align="center" wrap>
        {/* A step under the sheet's own title. */}
        <Text variant="heading" aria-level={3} className="text-2xl">
          {title}
        </Text>
        {standing ? <StatusMark {...standing} /> : null}
      </Row>
      {children}
    </Stack>
  );
}
