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

export interface EnquiryStatusActionsProps {
  readonly enquiry: Pick<HotelEnquiryStaffView, "id" | "projectId" | "status">;
  /** Whether moving it on is the next step itself: its first move is then the card's main button. */
  readonly isLead: boolean;
}

/** What a row of moves is for. */
const Label = ({ children }: { readonly children: string }) => (
  <Text weight="semibold" tone="muted" className="text-sm">
    {children}
  </Text>
);

/**
 * The buttons that move a request on: the moves open to the reader, the next one first, and a close that asks how it
 * ended. Nothing once it is closed, or for a role that only reads it.
 */
export function EnquiryStatusActions({ enquiry, isLead }: EnquiryStatusActionsProps) {
  const { move, pending } = useEnquiryMove(enquiry.id);
  const [closing, setClosing] = useState(false);
  const nexts = useEnquiryMoves(enquiry);
  if (nexts.length === 0) return null;
  const onward = nexts.filter((to) => to !== "closed");
  const lead = isLead ? onward[0] : undefined;
  const others = onward.filter((to) => to !== lead);
  return (
    <Stack gap={2.5}>
      {onward.length > 0 ? <Label>Move the enquiry to</Label> : null}
      {lead ? (
        <Button size="lg" fullWidth loading={pending} onPress={() => move(lead)}>
          {staffEnquiryBadge[lead].label}
        </Button>
      ) : null}
      <Row gap={2.5} wrap align="center">
        {others.map((to) => (
          <Button key={to} variant="secondary" size="sm" loading={pending} onPress={() => move(to)}>
            {staffEnquiryBadge[to].label}
          </Button>
        ))}
        {nexts.includes("closed") ? (
          <Button
            variant="link"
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
      <Label>How did it end?</Label>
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
