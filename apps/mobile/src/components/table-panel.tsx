import { use, type ReactNode } from "react";
import { View } from "react-native";

import { Card } from "@ampm/ui";

import { TeamLookContext } from "@/navigation/team-look";

/** How far a card stands from a table beside it: further in the new look, where a row reaches a little past its words. */
export const useGapBesideTable = (): 4.5 | 8 => (use(TeamLookContext) === null ? 4.5 : 8);

export interface TablePanelProps {
  /** A `DataTable`. */
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * What a team list's table stands on: in the team's new look the page itself, its words in line with the title over
 * them and a row's light reaching a little past them; a paper card before it.
 *
 *   <TablePanel testID="accounts-table"><DataTable columns={COLUMNS} rows={accounts} … /></TablePanel>
 */
export function TablePanel({ children, testID }: TablePanelProps) {
  const isOnPage = use(TeamLookContext) !== null;
  if (isOnPage) {
    return (
      <View className="-mx-3 lg:-mx-3.5" testID={testID}>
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
