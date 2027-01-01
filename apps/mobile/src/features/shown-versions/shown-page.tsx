import type { ReactNode } from "react";

import { Screen, ScreenHeader, Stack } from "@ampm/ui";

import { PageColumns, type PageColumnsProps } from "@/components/page-columns";
import { OwnWeddingTabs, type OwnWeddingSection } from "@/features/own-weddings/own-wedding-tabs";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { WeddingStopNote } from "@/features/own-weddings/wedding-stop-note";

export interface ShownPageProps extends Pick<PageColumnsProps, "main" | "side" | "ratio"> {
  readonly projectId: string;
  /** The part of the wedding it is in, whose tab leads back to all of them. */
  readonly section: OwnWeddingSection;
  readonly title: string;
  readonly subtitle: string;
  /** Where the way back goes: "All designs". */
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly tabBar?: ReactNode;
  /** Along a phone's foot in place of the menu, while an answer is asked for. */
  readonly foot?: ReactNode;
  /** A pop-up over the page. */
  readonly children?: ReactNode;
  readonly testID: string;
}

/**
 * The page of one thing the family was shown, a design, a menu or an invitation (AMenu): the way back to all of them, what
 * it is called with the parts of the wedding under it, then the thing itself and beside it their answer.
 *
 *   <ShownPage projectId={wedding.id} section="menus" title={menu.title} main={…} side={…} … />
 */
export function ShownPage(props: ShownPageProps) {
  const { projectId, section, title, subtitle, backLabel, onBack } = props;
  const { main, side, ratio, tabBar, foot, children, testID } = props;
  return (
    <Screen
      width="split"
      tabBar={foot ? undefined : tabBar}
      footer={foot}
      header={
        <Stack gap={4} className="md:pb-2 lg:gap-6 lg:pb-4">
          <ScreenHeader
            size="display"
            title={title}
            subtitle={subtitle}
            onBack={onBack}
            backLabel={backLabel}
          />
          <OwnWeddingTabs projectId={projectId} section={section} onReselect={onBack} />
        </Stack>
      }
      testID={testID}
    >
      <WeddingStopNote stop={useWeddingStops()(projectId)} />
      <PageColumns main={main} side={side} ratio={ratio} look="close" />
      {children}
    </Screen>
  );
}
