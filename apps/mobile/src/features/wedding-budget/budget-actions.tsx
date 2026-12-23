import { useState } from "react";
import { View } from "react-native";

import type { WeddingProjectStaffView } from "@ampm/core";
import { Button, useLayoutAt } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";

import type { BudgetRow } from "./budget-groups";
import { LinesSheet, type LinesAct } from "./lines-sheet";
import { useBudgetPermissions } from "./use-budget-permissions";

export interface BudgetActionsProps {
  readonly wedding: WeddingProjectStaffView;
  readonly rows: readonly BudgetRow[];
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
  { act: "show", label: "Show the family", icon: "eye" },
  { act: "ask", label: "Ask the family", icon: "send" },
] as const;

/** What can be done with the whole budget: show lines, ask for a yes, and add one, each for those who may. */
export function BudgetActions({ wedding, rows, onAdd }: BudgetActionsProps) {
  const isWide = useLayoutAt("md");
  const { canAdd } = useBudgetPermissions(wedding);
  const open = useOpenLines({ wedding, rows });
  const [act, setAct] = useState<LinesAct | null>(null);
  const acts = ACTS.filter((each) => open[each.act].length > 0);
  // Closing, the sheet keeps the lines it had.
  const shown = useLast(act) ?? "ask";
  return (
    <View className="w-full gap-2.5 md:w-auto md:flex-row md:gap-3">
      {acts.length > 0 ? (
        <View className="flex-row gap-2.5 md:gap-3">
          {acts.map((each) => (
            <Button
              key={each.act}
              variant="secondary"
              size={isWide ? "md" : "sm"}
              icon={isWide ? each.icon : undefined}
              onPress={() => setAct(each.act)}
              className="flex-auto"
              testID={`budget-${each.act}`}
            >
              {each.label}
            </Button>
          ))}
        </View>
      ) : null}
      {canAdd ? (
        <Button icon="plus" fullWidth={!isWide} onPress={onAdd} testID="budget-add">
          Add a line
        </Button>
      ) : null}
      <LinesSheet
        projectId={wedding.id}
        act={act}
        lines={open[shown]}
        onClose={() => setAct(null)}
      />
    </View>
  );
}
