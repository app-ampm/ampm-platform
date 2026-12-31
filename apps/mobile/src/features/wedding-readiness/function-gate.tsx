import type { FunctionChecks } from "@ampm/core";
import { Button, Row, useLayoutAt } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";

import { functionMoveWords, type FunctionVerb } from "./function-moves";
import { gateNote } from "./readiness.format";

export interface FunctionGateProps {
  readonly entry: FunctionChecks;
  readonly now: Date;
  /** What the reader may do with it on its day. */
  readonly moves: readonly FunctionVerb[];
  /** Whether its "Go live" is the page's one gold button. */
  readonly isGold: boolean;
  readonly onMove: (verb: FunctionVerb) => void;
}

/** Go live, over, or back again (D-419): pressed on the evening itself, so 56 tall on a phone. */
function Moves({ entry, moves, isGold, onMove }: Omit<FunctionGateProps, "now">) {
  const isPhone = !useLayoutAt("md");
  const lookOf = (verb: FunctionVerb) => {
    if (verb === "take-back") return "link";
    return verb === "go-live" && isGold ? "primary" : "secondary";
  };
  return (
    <Row gap={4} wrap align="center">
      {moves.map((verb) => (
        <Button
          key={verb}
          variant={lookOf(verb)}
          size={isPhone ? "lg" : "md"}
          onPress={() => onMove(verb)}
          testID={`function-${verb}-${entry.function.id}`}
        >
          {functionMoveWords(verb, entry).button}
        </Button>
      ))}
    </Row>
  );
}

/**
 * Whether a function can go live (AReady's "The wedding can't go live yet"), what keeps it, and going live once nothing
 * does.
 *
 *   <FunctionGate entry={entry} now={now} moves={["go-live"]} isGold onMove={ask} />
 */
export function FunctionGate({ now, ...moving }: FunctionGateProps) {
  const { entry, moves } = moving;
  return (
    <NotePanel {...gateNote(entry, now)} testID={`function-gate-${entry.function.id}`}>
      {moves.length > 0 ? <Moves {...moving} /> : null}
    </NotePanel>
  );
}
