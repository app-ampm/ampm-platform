import type { WeddingProjectStaffView } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import { stillToSettle } from "./still-to-settle";
import { useWeddingPermissions } from "./use-wedding-permissions";
import type { WeddingVerb } from "./wedding-moves";

export interface WeddingMoveButtonsProps {
  readonly wedding: WeddingProjectStaffView;
  readonly onMove: (verb: WeddingVerb) => void;
  readonly size?: "sm" | "md" | undefined;
}

/**
 * Start planning and put on hold, for those who may (D-307). Starting is the page's gold button once nothing
 * is left to settle. Resuming has its place on the band that says the wedding is on hold.
 */
export function WeddingMoveButtons({ wedding, onMove, size = "md" }: WeddingMoveButtonsProps) {
  const moves = useWeddingPermissions().movesOf(wedding);
  if (moves.length === 0 || moves.includes("resume")) return null;
  return (
    <Row gap={2} wrap>
      {moves.includes("start-planning") ? (
        <Button
          variant={stillToSettle(wedding) ? "secondary" : "primary"}
          size={size}
          onPress={() => onMove("start-planning")}
          testID="wedding-start-planning"
        >
          Start planning
        </Button>
      ) : null}
      {moves.includes("hold") ? (
        <Button
          variant="secondary"
          size={size}
          onPress={() => onMove("hold")}
          testID="wedding-hold"
        >
          Put on hold
        </Button>
      ) : null}
    </Row>
  );
}
