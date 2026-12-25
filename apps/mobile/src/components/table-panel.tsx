import { use, type ReactNode } from "react";
import { View } from "react-native";

import { Card, cn } from "@ampm/ui";

import { TeamLookContext } from "@/navigation/team-look";

/** How far a card stands from a table beside it: further in the new look, where a row reaches a little past its words. */
export const useGapBesideTable = (): 4.5 | 8 => (use(TeamLookContext) === null ? 4.5 : 8);

export interface TablePanelProps {
  /** A `DataTable`. */
  readonly children: ReactNode;
  /** Where the table's rows turn into blocks, when it is not at the usual 768 (`DataTable`'s `stackBelow`). */
  readonly stackBelow?: "lg" | undefined;
  readonly testID?: string | undefined;
}

/**
 * What a team list's table stands on: in the team's new look the page itself, its words in line with the title over
 * them and a row's light reaching a little past them; a paper card before it.
 *
 *   <TablePanel testID="accounts-table"><DataTable columns={COLUMNS} rows={accounts} … /></TablePanel>
 */
export function TablePanel({ children, stackBelow, testID }: TablePanelProps) {
  const isOnPage = use(TeamLookContext) !== null;
  if (isOnPage) {
    // A block's values stand closer to its end than a table's cells do.
    return (
      <View
        className={cn("-ml-3 -mr-1 lg:-mx-3.5", stackBelow === "lg" ? null : "md:-mx-3")}
        testID={testID}
      >
        {children}
      </View>
    );
  }
  return (
    <Card tone="paper" padding="none" className="px-4 pb-3 pt-4 md:rounded-3xl" testID={testID}>
      {children}
    </Card>
  );
}
