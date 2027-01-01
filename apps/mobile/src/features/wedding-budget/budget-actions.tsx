import { useState } from "react";

import type { WeddingProjectStaffView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";

import type { BudgetRow } from "./budget-groups";
import { LinesSheet, type LinesAct } from "./lines-sheet";
import { useBudgetPermissions } from "./use-budget-permissions";

export interface BudgetActionsProps {
  readonly wedding: WeddingProjectStaffView;
  readonly rows: readonly BudgetRow[];
  /** Whether adding a line leads the page: not while something else on it asks to be done first. */
  readonly isMain: boolean;
  readonly onAdd: () => void;
}

/** The lines each act can be done with, by someone who may. */
function useOpenLines({ wedding, rows }: Pick<BudgetActionsProps, "wedding" | "rows">) {
  const { rightsOn } = useBudgetPermissions(wedding);
  const lines = rows.map(({ line }) => line);
  return {
    show: lines.filter((line) => rightsOn(line).canShow),
    ask: lines.filter((line) => rightsOn(line).canAsk),
  };
}

const ACTS = [
  { act: "show", label: "Show the family" },
  { act: "ask", label: "Ask the family" },
] as const;

/** What can be done with the whole budget: show lines, ask for a yes, and add one, each for those who may. */
export function BudgetActions({ wedding, rows, isMain, onAdd }: BudgetActionsProps) {
  const { canAdd } = useBudgetPermissions(wedding);
  const open = useOpenLines({ wedding, rows });
  const [act, setAct] = useState<LinesAct | null>(null);
  // Closing, the sheet keeps the lines it had.
  const shown = useLast(act) ?? "ask";
  return (
    <>
      {ACTS.filter((each) => open[each.act].length > 0).map((each) => (
        <Button
          key={each.act}
          variant="secondary"
          onPress={() => setAct(each.act)}
          testID={`budget-${each.act}`}
        >
          {each.label}
        </Button>
      ))}
      {canAdd ? (
        <Button variant={isMain ? "primary" : "secondary"} onPress={onAdd} testID="budget-add">
          Add a line
        </Button>
      ) : null}
      <LinesSheet
        projectId={wedding.id}
        act={act}
        lines={open[shown]}
        onClose={() => setAct(null)}
      />
    </>
  );
}
