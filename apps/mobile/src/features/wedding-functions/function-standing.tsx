import { useState } from "react";

import { useCancelFunction, useConfirmFunction, useRemoveFunction } from "@ampm/api-client";
import type { WeddingFunction } from "@ampm/core";
import { Button, ConfirmSheet, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { weddingFunctionsHref } from "@/features/weddings/weddings.format";
import { useBackTo } from "@/navigation/use-back-to";

import { functionMoveWords, type FunctionVerb } from "./function-moves";

interface MoveSheetProps {
  readonly projectId: string;
  readonly fn: WeddingFunction;
  /** The move asked about; null while the sheet is closed. */
  readonly verb: FunctionVerb | null;
  readonly onClose: () => void;
}

/** Asks before a function is confirmed, cancelled or taken off; taken off, its page closes. */
function FunctionMoveSheet({ projectId, fn, verb, onClose }: MoveSheetProps) {
  const leave = useBackTo(weddingFunctionsHref(projectId));
  const confirm = useConfirmFunction(projectId, fn.id);
  const cancel = useCancelFunction(projectId, fn.id);
  const remove = useRemoveFunction(projectId);
  const change = useSheetChange(onClose);
  const shown = useLast(verb) ?? "confirm";
  const words = functionMoveWords(shown, fn);
  const isPending = confirm.isPending || cancel.isPending || remove.isPending;
  const submit = (): void => {
    if (!verb || isPending) return;
    const said = { title: words.done, tone: "success" } as const;
    if (verb !== "remove")
      return change(verb === "confirm" ? confirm : cancel, undefined, () => said);
    change(remove, fn.id, () => {
      leave();
      return said;
    });
  };
  return (
    <ConfirmSheet
      open={verb !== null}
      onClose={onClose}
      title={words.title}
      description={words.description}
      confirmLabel={words.confirm}
      cancelLabel="Not now"
      destructive={words.isDestructive}
      loading={isPending}
      onConfirm={submit}
      testID="function-move"
    />
  );
}

/** What stands in the way of a confirmation, or that the Project Manager gives it. */
function standingWords(fn: WeddingFunction, canConfirm: boolean): string {
  if (fn.status === "confirmed") return "It is going ahead as it is written here.";
  if (!canConfirm) return "It is planned. The wedding’s Project Manager confirms it.";
  const open = [fn.startTime ? null : "its time", fn.venue ? null : "its venue"].filter(Boolean);
  return open.length > 0
    ? `Still to settle: ${open.join(" and ")}. Confirm it once it is certain.`
    : "Its time and its venue are settled. Confirm it once it is certain.";
}

interface MoveButtonsProps {
  readonly moves: readonly FunctionVerb[];
  readonly onMove: (verb: FunctionVerb) => void;
}

function MoveButtons({ moves, onMove }: MoveButtonsProps) {
  return (
    <Stack gap={2} className="pt-1.5">
      {moves.includes("confirm") ? (
        <Button fullWidth onPress={() => onMove("confirm")} testID="function-confirm">
          Confirm it
        </Button>
      ) : null}
      <Row gap={5} wrap>
        {moves.includes("cancel") ? (
          <Button
            variant="link"
            size="sm"
            onPress={() => onMove("cancel")}
            testID="function-cancel"
          >
            Cancel it
          </Button>
        ) : null}
        {moves.includes("remove") ? (
          <Button
            variant="link"
            size="sm"
            onPress={() => onMove("remove")}
            testID="function-remove"
          >
            Take it off
          </Button>
        ) : null}
      </Row>
    </Stack>
  );
}

export interface FunctionStandingProps {
  readonly projectId: string;
  readonly fn: WeddingFunction;
  readonly moves: readonly FunctionVerb[];
}

/**
 * Where a function stands and what can be done about it (permission-matrix §7): confirm it, cancel it for
 * good, or take it off as a mistake while it is planned. Ivory for whoever has the yes to give. Nothing for someone who
 * may do none of them.
 *
 *   <FunctionStanding projectId={wedding.id} fn={fn} moves={rights.moves} />
 */
export function FunctionStanding({ projectId, fn, moves }: FunctionStandingProps) {
  const [verb, setVerb] = useState<FunctionVerb | null>(null);
  const isAsked = moves.includes("confirm");
  return (
    <>
      {moves.length > 0 ? (
        <Panel
          title={fn.status === "confirmed" ? "It’s confirmed" : "Is it going ahead?"}
          tone={isAsked ? "ivory" : undefined}
          testID="function-standing"
        >
          <Text className="text-md">{standingWords(fn, isAsked)}</Text>
          <MoveButtons moves={moves} onMove={setVerb} />
        </Panel>
      ) : null}
      <FunctionMoveSheet projectId={projectId} fn={fn} verb={verb} onClose={() => setVerb(null)} />
    </>
  );
}
