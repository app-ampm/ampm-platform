import type { ReactNode } from "react";

import { Row, Stack, StatusChip, Text, type IconName, type StatusTone } from "@ampm/ui";

/** Where a household stands with one thing: "They have a room", "Not said yet". */
export interface HouseholdStanding {
  readonly label: string;
  readonly tone: StatusTone;
  readonly icon: IconName;
}

export interface HouseholdPartProps {
  readonly title: string;
  readonly standing: HouseholdStanding | null;
  readonly children?: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * One part of a household's sheet under who is in it: how they travel, where they sleep.
 *
 *   <HouseholdPart title="Where they sleep" standing={ROOM_STANDINGS[data.standing]}>…</HouseholdPart>
 */
export function HouseholdPart({ title, standing, children, testID }: HouseholdPartProps) {
  return (
    <Stack gap={2} className="border-t border-subtle pt-3" testID={testID}>
      <Row gap={3} justify="between" wrap>
        <Text weight="extrabold" accessibilityRole="header">
          {title}
        </Text>
        {standing ? <StatusChip {...standing} size="sm" /> : null}
      </Row>
      {children}
    </Stack>
  );
}
