import { useState } from "react";

import { useClaimHotelInfoRequest, useReleaseHotelInfoRequest } from "@ampm/api-client";
import type { HotelInfoRequestFullView } from "@ampm/core";
import { Button, Row, Stack, useToast, type IconName } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";

import { refusalOf } from "./info-request.refusal";
import { infoRequestHotelName, sectionsText } from "./info-requests.format";
import { RejectRequestConfirm } from "./reject-request-confirm";
import { ReopenRequestConfirm } from "./reopen-request-confirm";
import { RequestChangesSheet } from "./request-changes-sheet";
import { reviewActionsFor } from "./review-moves";

/** The moves that open a sheet (the one-tap claim and release do not). */
type Sheet = "requestChanges" | "reject" | "reopen";

/** Claim for review: submitted → in_review, one tap, recording you as the reviewer. */
function ClaimButton({ request }: { readonly request: HotelInfoRequestFullView }) {
  const toast = useToast();
  const claim = useClaimHotelInfoRequest();
  const run = (): void => {
    if (claim.isPending) return;
    claim.mutate(
      { requestId: request.id },
      {
        onSuccess: () => toast.show({ title: "You are reading it now", tone: "success" }),
        onError: (refused) =>
          toast.show({
            title: refusalOf(refused, "Could not start reading it").message,
            tone: "danger",
          }),
      },
    );
  };
  return (
    <Button variant="ink" loading={claim.isPending} onPress={run} testID="review-claim">
      Start reading
    </Button>
  );
}

/** Release the claim: in_review → submitted, clearing the reviewer. */
function ReleaseButton({ request }: { readonly request: HotelInfoRequestFullView }) {
  const toast = useToast();
  const release = useReleaseHotelInfoRequest();
  const run = (): void => {
    if (release.isPending) return;
    release.mutate(
      { requestId: request.id },
      {
        onSuccess: () => toast.show({ title: "Someone else can read it now", tone: "success" }),
        onError: (refused) =>
          toast.show({
            title: refusalOf(refused, "Could not hand it back").message,
            tone: "danger",
          }),
      },
    );
  };
  return (
    <Button variant="ghost" loading={release.isPending} onPress={run} testID="review-release">
      Let someone else read it
    </Button>
  );
}

/** The three moves that open a sheet, in the order they show; claim and release fire directly instead. */
const SHEET_MOVES: readonly {
  readonly sheet: Sheet;
  readonly label: string;
  readonly icon: IconName;
  readonly variant: "secondary" | "destructive";
  readonly testID: string;
}[] = [
  {
    sheet: "requestChanges",
    label: "Ask for changes",
    icon: "message",
    variant: "secondary",
    testID: "review-request-changes",
  },
  {
    sheet: "reject",
    label: "Turn it down",
    icon: "x-circle",
    variant: "destructive",
    testID: "review-reject",
  },
  {
    sheet: "reopen",
    label: "Open it again",
    icon: "refresh",
    variant: "secondary",
    testID: "review-reopen",
  },
];

interface MoveButtonsProps {
  readonly allowed: ReturnType<typeof reviewActionsFor>;
  readonly request: HotelInfoRequestFullView;
  readonly onOpen: (sheet: Sheet) => void;
}

/** The moves the status allows. A form no one has read yet is the page's one gold band. */
function MoveButtons({ allowed, request, onOpen }: MoveButtonsProps) {
  return (
    <Stack gap={3} testID="review-actions">
      {allowed.claim ? (
        <ActionBanner
          icon="clipboard"
          title={`${infoRequestHotelName(request)} sent its form back`}
          action={<ClaimButton request={request} />}
          testID="review-waiting"
        >
          {`${sectionsText(request)} sections are done. Read it, then choose what to keep.`}
        </ActionBanner>
      ) : null}
      <Row gap={2} align="center" wrap>
        {SHEET_MOVES.filter((move) => allowed[move.sheet]).map((move) => (
          <Button
            key={move.sheet}
            variant={move.variant}
            icon={move.icon}
            onPress={() => onOpen(move.sheet)}
            testID={move.testID}
          >
            {move.label}
          </Button>
        ))}
        {allowed.release ? <ReleaseButton request={request} /> : null}
      </Row>
    </Stack>
  );
}

export interface ReviewActionsProps {
  /** The request in the full view: only a holder of `hotels.info_requests.update` (SA, HT) gets it. */
  readonly request: HotelInfoRequestFullView;
}

/**
 * The staff review's moves (plan §4.6, TW-100), each only where the status allows it (reviewActionsFor):
 * Start reading (the gold band) and handing it back (one tap), Ask for changes and Turn it down (with a
 * note or reason), and Open it again for one already in the list. Nothing shows once the status allows no move. The sheets stay mounted so a refresh of the
 * request never cuts one off mid-step.
 *
 *   {canUpdate && full ? <ReviewActions request={full} /> : null}
 */
export function ReviewActions({ request }: ReviewActionsProps) {
  const allowed = reviewActionsFor(request.status);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const close = (): void => setSheet(null);
  if (!Object.values(allowed).some(Boolean)) return null;
  return (
    <>
      <MoveButtons allowed={allowed} request={request} onOpen={setSheet} />
      <RequestChangesSheet
        open={sheet === "requestChanges"}
        requestId={request.id}
        reference={request.reference}
        onClose={close}
      />
      <RejectRequestConfirm
        open={sheet === "reject"}
        requestId={request.id}
        reference={request.reference}
        onClose={close}
      />
      <ReopenRequestConfirm
        open={sheet === "reopen"}
        requestId={request.id}
        reference={request.reference}
        onClose={close}
      />
    </>
  );
}
