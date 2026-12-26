import type { FunctionChecks } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import { functionMoveWords, type FunctionVerb } from "./function-moves";

export interface FunctionMoveButtonsProps {
  readonly entry: FunctionChecks;
  readonly moves: readonly FunctionVerb[];
  /** Whether its "Go live" is the page's one gold button. */
  readonly isGold: boolean;
  readonly onMove: (verb: FunctionVerb) => void;
}

/** Go live, over, or back again: what the reader may do with one function on its day (D-419). */
export function FunctionMoveButtons({ entry, moves, isGold, onMove }: FunctionMoveButtonsProps) {
  if (moves.length === 0) return null;
  const lookOf = (verb: FunctionVerb) => {
    if (verb === "take-back") return "ghost";
    return verb === "go-live" && isGold ? "primary" : "secondary";
  };
  return (
    <Row gap={2} wrap>
      {moves.map((verb) => (
        <Button
          key={verb}
          variant={lookOf(verb)}
          onPress={() => onMove(verb)}
          testID={`function-${verb}-${entry.function.id}`}
        >
          {functionMoveWords(verb, entry).button}
        </Button>
      ))}
    </Row>
  );
}
