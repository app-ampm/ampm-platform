import type { ReactNode } from "react";

import { Screen, ScreenHeader } from "@ampm/ui";

import { useBackTo } from "@/navigation/use-back-to";

import { DecidedList } from "./decided-list";

export interface DecidedScreenProps {
  readonly hasMany: boolean;
  readonly tabBar?: ReactNode;
}

/** What the family has decided, on a page of its own: a phone opens it from "See decided" (CP-35). */
export function DecidedScreen({ hasMany, tabBar }: DecidedScreenProps) {
  const back = useBackTo("/portal/approvals");
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={
        <ScreenHeader
          size="display"
          title="Already decided"
          onBack={back}
          backLabel="All approvals"
        />
      }
      testID="decided-screen"
    >
      <DecidedList hasMany={hasMany} />
    </Screen>
  );
}
