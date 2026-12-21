import { useState } from "react";

import { useTransitionEnquiry } from "@ampm/api-client";
import type { HotelEnquiryOutcome, HotelEnquiryStaffView, HotelEnquiryStatus } from "@ampm/core";
import { Button, Row, Stack, Text, useToast } from "@ampm/ui";

import { errorMessage } from "./consultancy-admin.form";
import { staffEnquiryBadge, statusWords } from "./consultancy-admin.format";

/**
 * The legal forward targets per status (the policy matrix §7 graph, role aside — the API still enforces
 * the per-role rule and the data guards, so e.g. →confirmed 409s until the milestones are done). `closed`
 * is split out because it needs an outcome. The first target is the pipeline's next step.
 */
const NEXT: Record<HotelEnquiryStatus, readonly HotelEnquiryStatus[]> = {
  draft: ["submitted", "closed"],
  submitted: ["awaiting_hotel", "proposal_received", "closed"],
  awaiting_hotel: ["response_received", "proposal_received", "closed"],
  response_received: ["negotiating", "visit_scheduled", "proposal_received", "closed"],
  negotiating: ["visit_scheduled", "proposal_received", "closed"],
  visit_scheduled: ["proposal_received", "closed"],
  proposal_received: ["client_decision", "closed"],
  client_decision: ["confirmed", "proposal_received", "closed"],
  confirmed: ["closed"],
  closed: [],
};

const OUTCOMES: readonly HotelEnquiryOutcome[] = [
  "booked",
  "declined",
  "no_availability",
  "withdrawn",
];

type Move = (to: HotelEnquiryStatus, outcome?: HotelEnquiryOutcome | null) => void;

/** Moves the enquiry; a denied (403) or guard-blocked (409) move says why in a toast. */
function useEnquiryMove(enquiryId: string): { readonly move: Move; readonly pending: boolean } {
  const toast = useToast();
  const transition = useTransitionEnquiry(enquiryId);
  const move: Move = (to, outcome = null) =>
    transition.mutate(
      { status: to, outcome, summary: null },
      {
        onError: (error) =>
          toast.show({ title: errorMessage(error, "Could not change the status"), tone: "danger" }),
      },
    );
  return { move, pending: transition.isPending };
}

type Enquiry = Pick<HotelEnquiryStaffView, "id" | "status" | "latestProposal">;

/** Whether the proposal asks more of the team now: its button is then the page's gold one. */
function isProposalNext({ latestProposal }: Enquiry): boolean {
  return latestProposal?.status === "draft" || latestProposal?.status === "revision_requested";
}

/**
 * The buttons that move an enquiry on: the legal moves, the next one first, and a close that asks how it
 * ended. The next move is the page's one gold button unless there is a proposal to send or revise.
 * Nothing once the enquiry is closed.
 */
export function EnquiryStatusActions({ enquiry }: { readonly enquiry: Enquiry }) {
  const { move, pending } = useEnquiryMove(enquiry.id);
  const [closing, setClosing] = useState(false);
  const nexts = NEXT[enquiry.status];
  if (nexts.length === 0) return null;
  return (
    <Stack gap={3} className="border-t border-subtle pt-3.5">
      <Text weight="semibold" tone="muted" className="text-sm">
        Move the enquiry to
      </Text>
      <Row gap={2} wrap>
        {nexts
          .filter((to) => to !== "closed")
          .map((to, index) => (
            <Button
              key={to}
              variant={index === 0 && !isProposalNext(enquiry) ? "primary" : "secondary"}
              size="sm"
              loading={pending}
              onPress={() => move(to)}
            >
              {staffEnquiryBadge[to].label}
            </Button>
          ))}
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={closing}
          onPress={() => setClosing((open) => !open)}
        >
          Close…
        </Button>
      </Row>
      {closing ? <CloseOutcomes pending={pending} onClose={move} /> : null}
    </Stack>
  );
}

function CloseOutcomes({
  pending,
  onClose,
}: {
  readonly pending: boolean;
  readonly onClose: Move;
}) {
  return (
    <Stack gap={2}>
      <Text weight="semibold" tone="muted" className="text-sm">
        How did it end?
      </Text>
      <Row gap={2} wrap>
        {OUTCOMES.map((outcome) => (
          <Button
            key={outcome}
            variant="secondary"
            size="sm"
            loading={pending}
            onPress={() => onClose("closed", outcome)}
          >
            {statusWords(outcome)}
          </Button>
        ))}
      </Row>
    </Stack>
  );
}
