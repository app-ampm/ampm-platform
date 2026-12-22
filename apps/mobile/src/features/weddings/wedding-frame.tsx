import type { ReactNode } from "react";

import type { WeddingProjectStaffView } from "@ampm/core";
import { Screen, ScreenHeader, Stack, StatusChip } from "@ampm/ui";

import { WeddingTabs, type WeddingSection } from "./wedding-tabs";
import { daysToGo, weddingDays, weddingStatus } from "./weddings.format";

/** Where the wedding stands, as a chip. */
export function WeddingChip({ wedding }: { readonly wedding: WeddingProjectStaffView }) {
  const { label, tone } = weddingStatus(wedding.status);
  return <StatusChip label={label} tone={tone} testID="wedding-status" />;
}

/** "12–14 Feb 2027, Raj Niwas Palace. 98 days to go." */
export function underName(wedding: WeddingProjectStaffView): string {
  const where = wedding.primaryHotel?.name ?? wedding.destination?.name;
  const days = weddingDays(wedding);
  return `${where ? `${days}, ${where}` : days}. ${daysToGo(wedding, new Date())}.`;
}

export interface WideWeddingFrameProps {
  readonly wedding: WeddingProjectStaffView;
  /** The tab that is on. */
  readonly section: WeddingSection;
  readonly tabBar: ReactNode;
  readonly onBack: () => void;
  readonly backLabel: string;
  /** What can be done about the wedding itself, at the right of its name. */
  readonly actions?: ReactNode;
  readonly children: ReactNode;
  readonly testID: string;
}

/**
 * The head of every page of a wedding from 768 up (Admin-Wedding, Admin-Function): whose it is, how far off,
 * where it stands and its tabs, over what the page holds.
 *
 *   <WideWeddingFrame wedding={wedding} section="people" onBack={back} backLabel="Back to weddings" …>
 */
export function WideWeddingFrame(props: WideWeddingFrameProps) {
  const { wedding, section, tabBar, onBack, backLabel, actions, children, testID } = props;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <Stack gap={4}>
          <ScreenHeader
            title={wedding.name}
            subtitle={underName(wedding)}
            onBack={onBack}
            backLabel={backLabel}
            badge={<WeddingChip wedding={wedding} />}
            actions={actions}
          />
          <WeddingTabs wedding={wedding} section={section} />
        </Stack>
      }
      testID={testID}
    >
      {children}
    </Screen>
  );
}
