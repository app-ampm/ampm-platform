import { useState } from "react";

import { useTransitionEnquiry } from "@ampm/api-client";
import type { HotelEnquiryOutcome, HotelEnquiryStaffView, HotelEnquiryStatus } from "@ampm/core";
import { Button, Row, Stack, Text, useToast } from "@ampm/ui";

import { errorMessage } from "./consultancy-admin.form";
import { staffEnquiryBadge, statusWords } from "./consultancy-admin.format";
import { useEnquiryMoves } from "./use-can-work-enquiry";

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

type Enquiry = Pick<HotelEnquiryStaffView, "id" | "projectId" | "status" | "latestProposal">;

/** Whether the proposal asks more of the team now: its button is then the page's gold one. */
function isProposalNext({ latestProposal }: Pick<Enquiry, "latestProposal">): boolean {
  return latestProposal?.status === "draft" || latestProposal?.status === "revision_requested";
}

/**
 * The buttons that move an enquiry on: the moves open to the reader, the next one first, and a close that
 * asks how it ended. The next move is the page's one gold button unless there is a proposal to send or
 * revise. Nothing once the enquiry is closed, or for a role that only reads it.
 */
export function EnquiryStatusActions({ enquiry }: { readonly enquiry: Enquiry }) {
  const { move, pending } = useEnquiryMove(enquiry.id);
  const [closing, setClosing] = useState(false);
  const nexts = useEnquiryMoves(enquiry);
  if (nexts.length === 0) return null;
  const onward = nexts.filter((to) => to !== "closed");
  return (
    <Stack gap={3} className="border-t border-subtle pt-3.5">
      {onward.length > 0 ? (
        <Text weight="semibold" tone="muted" className="text-sm">
          Move the enquiry to
        </Text>
      ) : null}
      <Row gap={2} wrap>
        {onward.map((to, index) => (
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
        {nexts.includes("closed") ? (
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={closing}
            onPress={() => setClosing((open) => !open)}
          >
            Close…
          </Button>
        ) : null}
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
