import type { ReactNode } from "react";

import { Row, Text } from "@ampm/ui";

export interface TitleWithChipProps {
  readonly title: string;
  /** Where it stands. */
  readonly chip: ReactNode;
  /** The name of the page; left out on a card, whose words are read as one. */
  readonly isHeading?: boolean | undefined;
}

/**
 * What a design or an invitation is called, with where it stands beside it; the chip goes under the title where the two
 * have no room side by side, as on a phone.
 *
 *   <TitleWithChip title={design.title} chip={<StatusChip {...chip} />} isHeading />
 */
export function TitleWithChip({ title, chip, isHeading = false }: TitleWithChipProps) {
  return (
    <Row gap={3} align="start" justify="between" wrap>
      <Text
        variant="title"
        accessibilityRole={isHeading ? "header" : undefined}
        className="min-w-56 flex-1"
      >
        {title}
      </Text>
      {chip}
    </Row>
  );
}
