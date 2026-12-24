import type { ReactNode } from "react";

import type { MeResponse } from "@ampm/core";
import { Screen, ScreenHeader } from "@ampm/ui";

import { SetupCard } from "@/features/own-weddings/setup-card";

import { ChatCard, OwnEnquiries } from "./home-links";
import { greeting } from "./portal.format";

export interface AppointedViewProps {
  readonly me: MeResponse;
  readonly tabBar?: ReactNode;
}

/**
 * The home between a client's yes to full management and the wedding AMPM makes of it (CP-01, CP-20): what is coming,
 * and nothing to buy. A plan of their own stays on the plan page.
 *
 *   <AppointedView me={me} tabBar={tabBar} />
 */
export function AppointedView({ me, tabBar }: AppointedViewProps) {
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader title={greeting(me.principal.name) ?? "Hello"} />}
      testID="portal-appointed"
    >
      <SetupCard />
      <OwnEnquiries me={me} />
      <ChatCard />
    </Screen>
  );
}
