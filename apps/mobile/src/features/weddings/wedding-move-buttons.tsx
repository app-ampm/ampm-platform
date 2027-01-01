import type { WeddingProjectStaffView } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import { stillToSettle } from "./still-to-settle";
import { useWeddingPermissions } from "./use-wedding-permissions";
import type { WeddingVerb } from "./wedding-moves";

/** The moves that are never the page's gold button, in the order they are offered. */
const QUIET: readonly { readonly verb: WeddingVerb; readonly label: string }[] = [
  { verb: "start-approvals", label: "Start approvals" },
  { verb: "mark-ready", label: "Mark as ready" },
  { verb: "go-live", label: "Go live" },
  { verb: "start-closing", label: "Start closing" },
  { verb: "hold", label: "Put on hold" },
  { verb: "take-back", label: "Take it back" },
];

export interface WeddingMoveButtonsProps {
  readonly wedding: WeddingProjectStaffView;
  readonly onMove: (verb: WeddingVerb) => void;
  readonly size?: "sm" | "md" | undefined;
}

/**
 * Where the wedding goes next and putting it on hold, for those who may (D-307, D-318, D-419). Starting to plan is the
 * page's gold button once nothing is left to settle. Resuming and getting ready have their place on the band that says
 * the wedding is on hold, or that its key approvals are in.
 */
export function WeddingMoveButtons({ wedding, onMove, size = "md" }: WeddingMoveButtonsProps) {
  const moves = useWeddingPermissions().movesOf(wedding);
  if (moves.length === 0 || moves.includes("resume")) return null;
  return (
    <Row gap={4} align="center" wrap>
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
      {QUIET.filter(({ verb }) => moves.includes(verb)).map(({ verb, label }) => (
        <Button
          key={verb}
          variant={verb === "take-back" || verb === "hold" ? "link" : "secondary"}
          size={size}
          onPress={() => onMove(verb)}
          testID={`wedding-${verb}`}
        >
          {label}
        </Button>
      ))}
    </Row>
  );
}
