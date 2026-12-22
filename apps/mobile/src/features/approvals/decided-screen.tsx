import type { ReactNode } from "react";

import { Screen, ScreenHeader, Stack } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { DecidedList } from "./decided-list";

export interface DecidedScreenProps {
  readonly hasMany: boolean;
  readonly tabBar?: ReactNode;
}

/** What the family has decided, on a page of its own: a phone opens it from "See decided" (App-Approvals). */
export function DecidedScreen({ hasMany, tabBar }: DecidedScreenProps) {
  const { isWide } = useWindowClass();
  const back = useBackTo("/portal/approvals");
  const title = "Already decided";
  const header = isWide ? (
    <Stack gap={2}>
      <BackLink label="Back to approvals" onPress={back} />
      <ScreenHeader size="display" title={title} />
    </Stack>
  ) : (
    <ScreenHeader title={title} onBack={back} backLabel="Back to approvals" />
  );
  return (
    <Screen width="split" tabBar={tabBar} header={header} testID="decided-screen">
      <DecidedList hasMany={hasMany} />
    </Screen>
  );
}
