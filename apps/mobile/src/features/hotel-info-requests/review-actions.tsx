import { useState } from "react";

import { useClaimHotelInfoRequest, useReleaseHotelInfoRequest } from "@ampm/api-client";
import type { HotelInfoRequestFullView } from "@ampm/core";
import { Button, Row, useToast, type IconName } from "@ampm/ui";

import { refusalOf } from "./info-request.refusal";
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
        onSuccess: () => toast.show({ title: `Reviewing ${request.reference}`, tone: "success" }),
        onError: (refused) =>
          toast.show({
            title: refusalOf(refused, "Could not claim the request").message,
            tone: "danger",
          }),
      },
    );
  };
  return (
    <Button
      variant="primary"
      size="sm"
      icon="check"
      loading={claim.isPending}
      onPress={run}
      testID="review-claim"
    >
      Claim for review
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
        onSuccess: () => toast.show({ title: `Released ${request.reference}`, tone: "success" }),
        onError: (refused) =>
          toast.show({
            title: refusalOf(refused, "Could not release the request").message,
            tone: "danger",
          }),
      },
    );
  };
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="arrow-left"
      loading={release.isPending}
      onPress={run}
      testID="review-release"
    >
      Release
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
    label: "Request changes",
    icon: "edit",
    variant: "secondary",
    testID: "review-request-changes",
  },
  {
    sheet: "reject",
    label: "Reject",
    icon: "x-circle",
    variant: "destructive",
    testID: "review-reject",
  },
  {
    sheet: "reopen",
    label: "Reopen",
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

/** The move buttons the status allows; the gold primary is Claim while a request waits to be reviewed. */
function MoveButtons({ allowed, request, onOpen }: MoveButtonsProps) {
  return (
    <Row gap={2} wrap testID="review-actions">
      {allowed.claim ? <ClaimButton request={request} /> : null}
      {allowed.release ? <ReleaseButton request={request} /> : null}
      {SHEET_MOVES.filter((move) => allowed[move.sheet]).map((move) => (
        <Button
          key={move.sheet}
          variant={move.variant}
          size="sm"
          icon={move.icon}
          onPress={() => onOpen(move.sheet)}
          testID={move.testID}
        >
          {move.label}
        </Button>
      ))}
    </Row>
  );
}

export interface ReviewActionsProps {
  /** The request in the full view: only a holder of `hotels.info_requests.update` (SA, HT) gets it. */
  readonly request: HotelInfoRequestFullView;
}

/**
 * The staff review's moves (plan §4.6, TW-100), each only where the status allows it (reviewActionsFor):
 * Claim and Release (one tap), Request changes and Reject (with a note or reason), and Reopen for a merged
 * request. Nothing shows once the status allows no move. The sheets stay mounted so a refresh of the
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
