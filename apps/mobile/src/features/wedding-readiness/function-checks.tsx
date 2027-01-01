import { useState, type ReactNode } from "react";

import { useStartReadiness } from "@ampm/api-client";
import type { FunctionChecks as Entry, ReadinessCheck } from "@ampm/core";
import { Button, Section, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { CheckRow, type CheckDoors } from "./check-row";
import type { CheckTarget } from "./use-check-form";
import type { CheckOfFunction } from "./exception-form";
import type { FunctionMoveAsk } from "./function-move-sheet";
import { firstFew, MoreRows } from "./more-rows";
import { sortedChecks, type SortedChecks } from "./readiness.format";
import type { ReadinessPermissions } from "./use-readiness-permissions";

/** Which sheet is open, and on what. */
export type ReadinessSheet =
  | { readonly sheet: "check"; readonly target: CheckTarget }
  | { readonly sheet: "stuck"; readonly target: ReadinessCheck }
  /** Asked for one of these: chosen in the sheet where there are several. */
  | { readonly sheet: "ask"; readonly target: readonly CheckOfFunction[] }
  | { readonly sheet: "answer"; readonly target: CheckOfFunction }
  | { readonly sheet: "move"; readonly target: FunctionMoveAsk };

export interface FunctionChecksProps {
  readonly projectId: string;
  readonly entry: Entry;
  readonly may: ReadinessPermissions;
  readonly now: Date;
  readonly open: (sheet: ReadinessSheet) => void;
}

/** Whether a Super Admin can be asked to let the function go live without it: nobody has asked, or has leave, yet. */
const canBeExcused = ({ status, isRequired, exception }: ReadinessCheck): boolean =>
  (status === "pending" || status === "blocked") &&
  isRequired &&
  exception?.status !== "asked" &&
  exception?.status !== "allowed";

/** The checks of a function that the reader may ask to go live without. */
export function excusable({ function: fn, checks }: Entry, may: ReadinessPermissions) {
  if (!may.canMark) return [];
  return (checks ?? []).filter(canBeExcused).map((check) => ({ function: fn, check }));
}

/** What can be opened on one check of the function, by who the reader is and where the check stands. */
function doorsOf({ entry, may, open }: FunctionChecksProps, check: ReadinessCheck): CheckDoors {
  const { function: fn } = entry;
  const target = { function: fn, check };
  const { status, exception } = check;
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
    onAsk:
      may.canMark && canBeExcused(check)
        ? () => open({ sheet: "ask", target: [target] })
        : undefined,
    onAnswer:
      may.canAllow && exception?.status === "asked"
        ? () => open({ sheet: "answer", target })
        : undefined,
  };
}

/** Before a function has its checks: the button that gives it AMPM's list. */
function NotStarted({ projectId, entry, may }: FunctionChecksProps) {
  const start = useStartReadiness(projectId);
  const change = useSheetChange(() => undefined);
  const { id, name } = entry.function;
  return (
    <Section title={`Before the ${name}`} testID={`checks-of-${id}`}>
      <Text>
        {may.canWrite
          ? "It has no checks yet. Start from AMPM’s own list, then change it."
          : "It has no checks yet."}
      </Text>
      {may.canWrite ? (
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
      ) : null}
    </Section>
  );
}

/** One more check for the function, for whoever writes the list. */
function AddCheck({ entry, open }: Pick<FunctionChecksProps, "entry" | "open">) {
  const { id: functionId, name: functionName } = entry.function;
  return (
    <Button
      variant="link"
      size="sm"
      accessibilityLabel={`Add a check before the ${functionName}`}
      onPress={() => open({ sheet: "check", target: { functionId, functionName, check: "new" } })}
      testID={`checks-add-${functionId}`}
    >
      Add a check
    </Button>
  );
}

interface PartsProps {
  readonly entry: Entry;
  readonly sorted: SortedChecks;
  readonly rowOf: (check: ReadinessCheck) => ReactNode;
  readonly add: ReactNode;
}

/** Each part that has something in it; adding a check stands beside the first of them. */
function Parts({ entry, sorted: { stops, canWait, settled }, rowOf, add }: PartsProps) {
  const { id, name } = entry.function;
  if (stops.length + canWait.length + settled.length === 0) {
    return (
      <Section title={`Before the ${name}`} trailing={add} testID={`checks-of-${id}`}>
        <Text>Nothing is on its list yet.</Text>
      </Section>
    );
  }
  const parts = [
    { title: `Stops the ${name} going ahead`, checks: stops, testID: `checks-of-${id}` },
    { title: "Can wait", checks: canWait, testID: `checks-can-wait-${id}` },
    { title: "Ready", checks: settled, testID: `checks-ready-${id}` },
  ].filter(({ checks }) => checks.length > 0);
  const done = firstFew(settled.map(rowOf));
  return parts.map(({ title, checks, testID }, at) => (
    <Section
      key={testID}
      title={title}
      titleClassName="lg:text-3xl"
      trailing={at === 0 ? add : undefined}
      testID={testID}
    >
      {checks === settled ? (
        <MoreRows
          {...done}
          show={`Show ${String(done.rest.length)} more`}
          hide="Show fewer"
          testID={`checks-done-${id}`}
        />
      ) : (
        <RowList>{checks.map(rowOf)}</RowList>
      )}
    </Section>
  ));
}

function Lists(props: FunctionChecksProps & { readonly checks: readonly ReadinessCheck[] }) {
  const { projectId, entry, may, now, checks } = props;
  const [openId, setOpenId] = useState<string | null>(null);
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
    <Parts
      entry={entry}
      sorted={sortedChecks(checks, now)}
      rowOf={rowOf}
      add={may.canWrite ? <AddCheck {...props} /> : undefined}
    />
  );
}

/**
 * One function's checks (AReady, TW-74): what it can't go live without, what can wait, and what is ready.
 *
 *   <FunctionChecks projectId={projectId} entry={entry} may={may} now={now} open={setSheet} />
 */
export function FunctionChecks(props: FunctionChecksProps) {
  const { checks } = props.entry;
  return checks ? <Lists {...props} checks={checks} /> : <NotStarted {...props} />;
}
