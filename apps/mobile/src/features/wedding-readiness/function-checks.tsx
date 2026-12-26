import { useState } from "react";

import { useStartReadiness } from "@ampm/api-client";
import type { FunctionChecks as Entry, ReadinessCheck } from "@ampm/core";
import { Button, ProgressBar, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { Fold } from "@/components/fold";
import { Panel } from "@/components/panel";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { CheckRow, type CheckDoors } from "./check-row";
import type { CheckOfFunction } from "./exception-form";
import { FunctionMoveButtons } from "./function-move-buttons";
import type { FunctionMoveAsk } from "./function-move-sheet";
import type { FunctionVerb } from "./function-moves";
import {
  countWords,
  functionWhen,
  gateWords,
  openAndSettled,
  readinessLook,
  requiredCount,
} from "./readiness.format";
import type { CheckTarget } from "./use-check-form";
import type { ReadinessPermissions } from "./use-readiness-permissions";

/** Which sheet is open, and on what. */
export type ReadinessSheet =
  | { readonly sheet: "check"; readonly target: CheckTarget }
  | { readonly sheet: "stuck"; readonly target: ReadinessCheck }
  | { readonly sheet: "ask" | "answer"; readonly target: CheckOfFunction }
  | { readonly sheet: "move"; readonly target: FunctionMoveAsk };

export interface FunctionChecksProps {
  readonly projectId: string;
  readonly entry: Entry;
  readonly may: ReadinessPermissions;
  readonly now: Date;
  /** What the reader may do with it on its day; none unless told. */
  readonly moves?: readonly FunctionVerb[] | undefined;
  /** Whether its "Go live" is the page's one gold button. */
  readonly isGold?: boolean | undefined;
  readonly open: (sheet: ReadinessSheet) => void;
}

/** How many of the required ones are met, as a bar with a part for each. */
function Progress({ entry, now }: Pick<FunctionChecksProps, "entry" | "now">) {
  const { required, met } = requiredCount(entry, now);
  if (required === 0) return null;
  return (
    <Stack gap={1.5}>
      <Text weight="bold">{countWords(entry, now)}</Text>
      <ProgressBar
        value={met / required}
        steps={required}
        label={`Checks before the ${entry.function.name}`}
        valueText={countWords(entry, now)}
      />
      <Text tone="muted">{gateWords(entry, now)}</Text>
    </Stack>
  );
}

/** What can be opened on one check of the function, by who the reader is and where the check stands. */
function doorsOf({ entry, may, open }: FunctionChecksProps, check: ReadinessCheck): CheckDoors {
  const { function: fn } = entry;
  const target = { function: fn, check };
  const { status, isRequired, exception } = check;
  const isOpen = status === "pending" || status === "blocked";
  const isAsked = exception?.status === "asked";
  const canAsk = may.canMark && isOpen && isRequired;
  const isFree = !isAsked && exception?.status !== "allowed";
  return {
    onChange:
      may.canWrite && status !== "not_applicable"
        ? () => {
            const of = { functionId: fn.id, functionName: fn.name, check };
            open({ sheet: "check", target: of });
          }
        : undefined,
    onStuck:
      may.canMark && status === "pending"
        ? () => open({ sheet: "stuck", target: check })
        : undefined,
    onAsk: canAsk && isFree ? () => open({ sheet: "ask", target }) : undefined,
    onAnswer: may.canAllow && isAsked ? () => open({ sheet: "answer", target }) : undefined,
  };
}

/** Before a function has its checks: the button that gives it AMPM's list. */
function NotStarted({ projectId, entry, may }: FunctionChecksProps) {
  const start = useStartReadiness(projectId);
  const change = useSheetChange(() => undefined);
  const { id, name } = entry.function;
  if (!may.canWrite) return <Text tone="muted">It has no checks yet.</Text>;
  return (
    <Stack gap={3}>
      <Text tone="muted">It has no checks yet. Start from AMPM’s own list, then change it.</Text>
      <Button
        variant="secondary"
        className="self-start"
        loading={start.isPending}
        onPress={() =>
          change(start, { functionIds: [id] }, () => ({
            title: `The ${name} has its checks`,
            tone: "success",
          }))
        }
        testID={`checks-start-${id}`}
      >
        Give it its checks
      </Button>
    </Stack>
  );
}

/** One more check for the function, for whoever writes the list. */
function AddCheck({ entry, may, open }: FunctionChecksProps) {
  const { id: functionId, name: functionName } = entry.function;
  if (!may.canWrite) return null;
  return (
    <Button
      variant="link"
      size="sm"
      icon="plus"
      className="self-start"
      onPress={() => open({ sheet: "check", target: { functionId, functionName, check: "new" } })}
      testID={`checks-add-${functionId}`}
    >
      Add a check
    </Button>
  );
}

function List(props: FunctionChecksProps & { readonly checks: readonly ReadinessCheck[] }) {
  const { projectId, entry, may, now, checks } = props;
  const [openId, setOpenId] = useState<string | null>(null);
  const { open: left, settled } = openAndSettled(checks);
  const rowOf = (check: ReadinessCheck) => (
    <CheckRow
      key={check.id}
      projectId={projectId}
      check={check}
      now={now}
      may={may}
      isOpen={openId === check.id}
      onToggle={() => setOpenId(openId === check.id ? null : check.id)}
      doors={doorsOf(props, check)}
    />
  );
  return (
    <Stack gap={3.5}>
      {left.length > 0 ? <Stack>{left.map(rowOf)}</Stack> : null}
      {settled.length > 0 ? (
        <Fold label={`${settled.length} done`} testID={`checks-done-${entry.function.id}`}>
          <Stack>{settled.map(rowOf)}</Stack>
        </Fold>
      ) : null}
      <AddCheck {...props} />
    </Stack>
  );
}

/**
 * One function and what has to be right before it goes live: how far it is, the checks still open, and those that are
 * done folded away (Team-Readiness, TW-74).
 *
 *   <FunctionChecks projectId={projectId} entry={entry} may={may} now={now} open={setSheet} />
 */
export function FunctionChecks(props: FunctionChecksProps) {
  const { entry, now, moves = [], isGold = false, open } = props;
  const { function: fn, readiness, checks } = entry;
  return (
    <Panel
      title={fn.name}
      trailing={checks ? <StatusChip {...readinessLook(readiness)} /> : undefined}
      testID={`checks-of-${fn.id}`}
    >
      <Row gap={2} wrap>
        <Text tone="muted">{[functionWhen(entry), fn.venue].filter(Boolean).join(". ")}</Text>
      </Row>
      {checks ? (
        <>
          <Progress entry={entry} now={now} />
          <FunctionMoveButtons
            entry={entry}
            moves={moves}
            isGold={isGold}
            onMove={(verb) => open({ sheet: "move", target: { verb, entry } })}
          />
          <List {...props} checks={checks} />
        </>
      ) : (
        <NotStarted {...props} />
      )}
    </Panel>
  );
}
