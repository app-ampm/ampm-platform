import { use, type ReactNode } from "react";

import type { WeddingProjectStaffView } from "@ampm/core";
import { PhotoPlaceholder, Row, sceneFor, Screen, ScreenHeader, Stack, StatusChip } from "@ampm/ui";

import { TeamLookContext, useIsListed } from "@/navigation/team-look";

import type { WeddingSection } from "./wedding-here";
import { WeddingTabs } from "./wedding-tabs";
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
  /** The page that shows, or that what shows is under. */
  readonly section: WeddingSection;
  readonly tabBar: ReactNode;
  readonly onBack: () => void;
  readonly backLabel: string;
  /** What can be done about the wedding itself, at the right of its name. */
  readonly actions?: ReactNode;
  readonly children: ReactNode;
  readonly testID: string;
}

type HeadProps = Omit<WideWeddingFrameProps, "children" | "tabBar" | "testID">;

/** The wedding's name with what goes with it; the drawing of its place where no arrow back stands before the name. */
function WeddingHead({ wedding, onBack, backLabel, actions }: HeadProps) {
  const isListed = useIsListed(false);
  const header = (
    <ScreenHeader
      title={wedding.name}
      subtitle={underName(wedding)}
      onBack={isListed ? undefined : onBack}
      backLabel={backLabel}
      badge={<WeddingChip wedding={wedding} />}
      actions={actions}
      className="flex-1"
    />
  );
  if (!isListed) return header;
  return (
    <Row gap={5} align="center">
      <PhotoPlaceholder
        scene={sceneFor(wedding.destination?.name)}
        className="h-20 w-28 shrink-0 rounded-xl"
      />
      {header}
    </Row>
  );
}

/**
 * The head of every page of a wedding from 768 up (Admin-Wedding, Admin-Function): whose it is, how far off and
 * where it stands, over what the page holds. The old menu's tabs are under it; the team's new menu lists the
 * wedding's pages itself.
 *
 *   <WideWeddingFrame wedding={wedding} section="people" onBack={back} backLabel="Back to weddings" …>
 */
export function WideWeddingFrame(props: WideWeddingFrameProps) {
  const { tabBar, children, testID, ...head } = props;
  const hasTabs = use(TeamLookContext) === null;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <Stack gap={4}>
          <WeddingHead {...head} />
          {hasTabs ? <WeddingTabs wedding={head.wedding} section={head.section} /> : null}
        </Stack>
      }
      testID={testID}
    >
      {children}
    </Screen>
  );
}
