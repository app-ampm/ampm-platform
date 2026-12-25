import type { ReactNode } from "react";

import { Screen, ScreenHeader, Stack } from "@ampm/ui";

import { useIsNewLook } from "@/navigation/use-is-new-look";

import { parseStage } from "./lead-stage";
import { LeadsListScreen } from "./leads-list-screen";
import { LeadsPage } from "./leads-page";
import { LeadsLoading } from "./leads-states";

export interface LeadsScreenProps {
  readonly tabBar?: ReactNode;
  /** The stage the address asks for (`/leads?status=new`). */
  readonly status?: string | string[] | undefined;
}

/**
 * The leads as the person's look has them: the page of the team's new look, or the one before it.
 *
 *   <LeadsScreen tabBar={<AppTabBar />} status={status} />
 */
export function LeadsScreen({ tabBar, status }: LeadsScreenProps) {
  const isNewLook = useIsNewLook();
  const stage = parseStage(Array.isArray(status) ? status[0] : status);
  if (isNewLook === null) {
    return (
      <Screen width="wide" tabBar={tabBar} header={<ScreenHeader title="Leads" />}>
        <Stack>
          <LeadsLoading isBoard={false} />
        </Stack>
      </Screen>
    );
  }
  if (isNewLook) return <LeadsPage tabBar={tabBar} stage={stage} />;
  return <LeadsListScreen tabBar={tabBar} onlyNew={stage === "new"} />;
}
