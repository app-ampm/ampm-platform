import type { DesignListItem } from "@ampm/core";
import { Icon, Row, Text } from "@ampm/ui";

import { unansweredWords } from "./designs.format";

/**
 * On a design's card: how much of what the family wrote waits for AMPM (D-337); nothing while it is all answered.
 *
 *   <ToAnswer design={design} />
 */
export function ToAnswer({ design }: { readonly design: DesignListItem }) {
  const words = unansweredWords(design);
  if (!words) return null;
  return (
    <Row gap={2} testID={`design-to-answer-${design.id}`}>
      <Icon name="message" size="sm" />
      <Text weight="bold" className="flex-1">
        {words}
      </Text>
    </Row>
  );
}
