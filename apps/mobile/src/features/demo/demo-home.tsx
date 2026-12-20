import { useState, type ReactNode } from "react";

import type { DemoContactKind, MeResponse } from "@ampm/core";
import { Columns, Screen, ScreenHeader, useLayoutAt } from "@ampm/ui";

import { PushOfferCard } from "@/features/notifications/push/push-offer-card";
import { greeting } from "@/features/portal/portal.format";
import { SavedPreview } from "@/features/portal/saved-preview";

import { DemoContactSheet } from "./demo-contact-sheet";
import { DemoHotelsEntry } from "./demo-hotels-entry";
import { DemoIncludesCard } from "./demo-includes-card";
import { DemoTalkCard } from "./demo-talk-card";

export interface DemoHomeProps {
  readonly me: MeResponse;
  readonly tabBar?: ReactNode;
}

/**
 * The demo prospect's home (DM-01, then CP-01's search): what the demo includes, Talk to AMPM, the way
 * into the demo hotels and the shortlist. A prospect cannot buy the plan themselves: AMPM converts them
 * when they are ready (Flow 1), so the activation page never shows here. From 1024 the two cards sit
 * side by side (1 : 1); phones stack them.
 *
 *   <DemoHome me={me} tabBar={tabBar} />
 */
export function DemoHome({ me, tabBar }: DemoHomeProps) {
  const isDesktop = useLayoutAt("lg");
  const [asking, setAsking] = useState<DemoContactKind | null>(null);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader eyebrow={greeting(me.principal.name)} title="Your AMPM demo" />}
      testID="demo-home"
    >
      <Columns ratios={[1, 1]} gap={isDesktop ? 4.5 : 4}>
        <DemoIncludesCard className="lg:flex-1" />
        <DemoTalkCard onAsk={setAsking} className="lg:flex-1" />
      </Columns>
      <PushOfferCard />
      <DemoHotelsEntry />
      <SavedPreview />
      <DemoContactSheet kind={asking} onClose={() => setAsking(null)} />
    </Screen>
  );
}
