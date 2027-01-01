import { useState } from "react";

import { useStaffEnquiry } from "@ampm/api-client";
import type { HotelEnquiryStaffDetailView } from "@ampm/core";
import {
  QueryErrorState,
  ScreenHeader,
  SegmentedControl,
  Stack,
  Stepper,
  useLayoutAt,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { ROLE_WITHOUT_GRANT } from "./consultancy-admin.format";
import { EnquiryAgreementNotice } from "./enquiry-agreement-notice";
import { EnquiryBooking } from "./enquiry-booking";
import { ENQUIRY_FALLBACK_TITLE, EnquiryHeading, type WayBack } from "./enquiry-heading";
import { PIPELINE_STEPS, pipelineIndex, type EnquiryTab } from "./enquiry-next-step";
import { EnquiryPaneLoading } from "./enquiry-pane-loading";
import { EnquiryRequest } from "./enquiry-request";

const TABS: ReadonlyArray<{ readonly value: EnquiryTab; readonly label: string }> = [
  { value: "enquiry", label: "The request" },
  { value: "booking", label: "Booking" },
];

export interface EnquiryPaneProps {
  readonly enquiryId: string;
  readonly back: WayBack;
}

/**
 * One hotel request (ARequestTeam, AmRequestTeam): who asked and for what, how far it is, then its two parts. "The
 * request" has what has been said, the proposal and what to do next; "Booking" the agreements, visits and milestones.
 */
export function EnquiryPane({ enquiryId, back }: EnquiryPaneProps) {
  const enquiry = useStaffEnquiry(enquiryId);
  const goToSignIn = useGoToSignIn();
  if (enquiry.isPending) return <EnquiryPaneLoading back={back} />;
  if (enquiry.isError)
    return (
      <Stack gap={5}>
        <ScreenHeader title={ENQUIRY_FALLBACK_TITLE} onBack={back.onPress} backLabel={back.label} />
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
  readonly back: WayBack;
}

/** The loaded request: its head and how far it is, then the open part. */
function EnquiryWorkspace({ enquiry, back }: WorkspaceProps) {
  const [tab, setTab] = useState<EnquiryTab>("enquiry");
  // On a phone the steps' names have no room in the bar; they are still read.
  const isWide = useLayoutAt("md");
  const openBooking = () => setTab("booking");
  return (
    <Stack gap={8} testID="enquiry-pane">
      <Stack gap={5}>
        <EnquiryHeading enquiry={enquiry} back={back} />
        <Stepper
          orientation="bars"
          steps={PIPELINE_STEPS}
          current={pipelineIndex(enquiry.status)}
          hasLabels={isWide}
          accessibilityLabel="Enquiry pipeline"
          testID="enquiry-pipeline"
        />
        <EnquiryAgreementNotice
          enquiryId={enquiry.id}
          onOpenBooking={tab === "booking" ? undefined : openBooking}
        />
        <SegmentedControl
          variant="tabs"
          accessibilityLabel="Parts of the request"
          options={TABS}
          value={tab}
          onChange={(value) => setTab(value === "booking" ? "booking" : "enquiry")}
          testID="enquiry-tabs"
        />
      </Stack>
      {tab === "booking" ? (
        <EnquiryBooking enquiry={enquiry} />
      ) : (
        <EnquiryRequest enquiry={enquiry} onOpenBooking={openBooking} />
      )}
    </Stack>
  );
}
