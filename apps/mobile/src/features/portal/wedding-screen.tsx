import type { ReactNode } from "react";

import { OwnWeddingScreen } from "@/features/own-weddings/own-wedding-screen";
import type { OwnWeddingSection } from "@/features/own-weddings/own-wedding-tabs";

import { WeddingGate } from "./wedding-gate";

export interface WeddingScreenProps {
  /** The one the address names; without it, the wedding that is under way. */
  readonly weddingId?: string | undefined;
  /** Which of its pages: the programme unless another is named. */
  readonly section?: OwnWeddingSection | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * The Wedding tab, `/portal/wedding`: the client's own wedding once AMPM plans it (CP-21, CP-22), the sample
 * one for a demo prospect (D-316), and before either what the tab becomes.
 *
 *   <WeddingScreen weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function WeddingScreen({ weddingId, section = "programme", tabBar }: WeddingScreenProps) {
  return (
    <WeddingGate tabBar={tabBar}>
      {(weddings) => (
        <OwnWeddingScreen
          weddings={weddings}
          weddingId={weddingId}
          section={section}
          tabBar={tabBar}
        />
      )}
    </WeddingGate>
  );
}
