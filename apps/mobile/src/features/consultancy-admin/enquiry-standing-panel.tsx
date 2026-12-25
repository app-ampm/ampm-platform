import type { HotelEnquiryStaffView } from "@ampm/core";
import { Button, Stack, Stepper, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { EnquiryFamilyAnswer } from "./enquiry-family-answer";
import { nextStep, PIPELINE_STEPS, pipelineIndex, type EnquiryTab } from "./enquiry-next-step";
import { EnquiryStatusActions } from "./enquiry-status-actions";
import { useCanWorkEnquiry } from "./use-can-work-enquiry";

export interface EnquiryStandingPanelProps {
  readonly enquiry: Pick<
    HotelEnquiryStaffView,
    "id" | "projectId" | "status" | "outcome" | "latestProposal"
  >;
  /** Opens the tab the next step's work is on. */
  readonly onOpenTab: (tab: EnquiryTab) => void;
}

/** Opens another tab, where the next step is done; none while the work is on this one. */
const TAB_ACTION: Record<Exclude<EnquiryTab, "enquiry">, string> = {
  booking: "Go to booking",
  activity: "Go to activity",
};

/**
 * Where the enquiry stands with the team: the five steps (New, With the hotel, Proposal, Client decision,
 * Confirmed), the one thing to do next, and the buttons that move it on or close it. For a reader who does not
 * work enquiries the next step is named as the hotel team's, so it asks nothing of them.
 */
export function EnquiryStandingPanel({ enquiry, onOpenTab }: EnquiryStandingPanelProps) {
  const { title, detail, tab } = nextStep(enquiry);
  const target = tab === "enquiry" ? null : tab;
  const isTheirs = !useCanWorkEnquiry(enquiry) && enquiry.status !== "closed";
  return (
    <Panel title="Where it stands" testID="enquiry-pipeline">
      <Stepper
        steps={PIPELINE_STEPS}
        current={pipelineIndex(enquiry.status)}
        accessibilityLabel="Enquiry pipeline"
      />
      <Stack gap={1} testID="enquiry-next-step">
        {isTheirs ? <Text tone="muted">Next, for the hotel team</Text> : null}
        <Text weight="extrabold" tone="primary" className="text-lg">
          {title}
        </Text>
        <Text>{detail}</Text>
        {target ? (
          <Button variant="link" size="sm" iconEnd="arrow-right" onPress={() => onOpenTab(target)}>
            {TAB_ACTION[target]}
          </Button>
        ) : null}
      </Stack>
      {enquiry.projectId && enquiry.latestProposal ? (
        <EnquiryFamilyAnswer proposalId={enquiry.latestProposal.id} />
      ) : null}
      <EnquiryStatusActions enquiry={enquiry} />
    </Panel>
  );
}
