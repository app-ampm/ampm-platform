import { useState } from "react";

import { useStaffEnquiry } from "@ampm/api-client";
import type { HotelEnquiryStaffDetailView } from "@ampm/core";
import { QueryErrorState, ScreenHeader, SegmentedControl, Stack, useLayoutAt } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { ROLE_WITHOUT_GRANT } from "./consultancy-admin.format";
import { EnquiryActivity } from "./enquiry-activity";
import { EnquiryAgreementNotice } from "./enquiry-agreement-notice";
import { AgreementSection } from "./enquiry-agreements";
import { EnquiryAnswer } from "./enquiry-answer";
import { EnquiryDetails } from "./enquiry-details";
import { EnquiryFrame, type WayBack } from "./enquiry-frame";
import { ENQUIRY_FALLBACK_TITLE, EnquiryChip, EnquiryHeading } from "./enquiry-heading";
import type { EnquiryTab } from "./enquiry-next-step";
import { EnquiryPaneLoading } from "./enquiry-pane-loading";
import { EnquiryPicture } from "./enquiry-picture";
import { MilestonesSection } from "./milestones-section";
import { VisitsSection } from "./visits-section";

const TABS: ReadonlyArray<{ readonly value: EnquiryTab; readonly label: string }> = [
  { value: "enquiry", label: "Enquiry" },
  { value: "booking", label: "Booking" },
  { value: "activity", label: "Activity" },
];

function isTab(value: string): value is EnquiryTab {
  return TABS.some((tab) => tab.value === value);
}

export interface EnquiryPaneProps {
  readonly enquiryId: string;
  /** The way back to the list, below 1024; none where the list stands beside the enquiry. */
  readonly back?: WayBack | undefined;
}

/**
 * One enquiry: its hotel's picture, who it is for and where it stands, then three tabs. "Enquiry" has
 * what the client asked, the proposal and what to do next; "Booking" the agreements, site visits and
 * milestones; "Activity" what has happened, with the hotel's replies.
 */
export function EnquiryPane({ enquiryId, back }: EnquiryPaneProps) {
  const enquiry = useStaffEnquiry(enquiryId);
  const goToSignIn = useGoToSignIn();
  if (enquiry.isPending) return <EnquiryPaneLoading back={back} />;
  if (enquiry.isError)
    return (
      <Stack gap={5} className="px-4.5 pt-4 md:px-0 md:pt-0">
        {back ? (
          <ScreenHeader
            title={ENQUIRY_FALLBACK_TITLE}
            onBack={back.onPress}
            backLabel={back.label}
          />
        ) : null}
        <QueryErrorState
          error={enquiry.error}
          onRetry={() => void enquiry.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to view this enquiry" }}
          notFound={{ title: "Enquiry not found" }}
          forbidden={ROLE_WITHOUT_GRANT}
        />
      </Stack>
    );
  return <EnquiryWorkspace enquiry={enquiry.data} back={back} />;
}

interface WorkspaceProps {
  readonly enquiry: HotelEnquiryStaffDetailView;
  readonly back: WayBack | undefined;
}

/** The loaded enquiry: the card with its tabs, then what the open tab stands on the page below it. */
function EnquiryWorkspace({ enquiry, back }: WorkspaceProps) {
  const [tab, setTab] = useState<EnquiryTab>("enquiry");
  const isWide = useLayoutAt("md");
  const toBooking = tab === "booking" ? undefined : () => setTab("booking");
  return (
    <Stack gap={5} testID="enquiry-pane">
      <EnquiryFrame
        picture={<EnquiryPicture enquiry={enquiry} />}
        back={back}
        chip={isWide ? null : <EnquiryChip enquiry={enquiry} />}
      >
        <EnquiryHeading enquiry={enquiry} isBesideList={back === undefined} />
        <EnquiryAgreementNotice enquiryId={enquiry.id} onOpenBooking={toBooking} />
        <SegmentedControl
          variant="tabs"
          accessibilityLabel="Enquiry sections"
          options={TABS}
          value={tab}
          onChange={(value) => setTab(isTab(value) ? value : "enquiry")}
          testID="enquiry-tabs"
        />
        {tab === "enquiry" ? <EnquiryAnswer enquiry={enquiry} /> : null}
      </EnquiryFrame>
      <Stack gap={5} className="px-4.5 md:px-0">
        <TabPanels enquiry={enquiry} tab={tab} onOpenTab={setTab} />
      </Stack>
    </Stack>
  );
}

function TabPanels({
  enquiry,
  tab,
  onOpenTab,
}: {
  readonly enquiry: HotelEnquiryStaffDetailView;
  readonly tab: EnquiryTab;
  readonly onOpenTab: (tab: EnquiryTab) => void;
}) {
  switch (tab) {
    case "enquiry":
      return <EnquiryDetails enquiry={enquiry} onOpenTab={onOpenTab} />;
    case "booking":
      return (
        <>
          <AgreementSection enquiryId={enquiry.id} accountId={enquiry.accountId} />
          <VisitsSection enquiryId={enquiry.id} />
          <MilestonesSection enquiryId={enquiry.id} />
        </>
      );
    case "activity":
      return <EnquiryActivity enquiry={enquiry} />;
  }
}
