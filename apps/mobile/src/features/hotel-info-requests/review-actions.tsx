import { useClaimHotelInfoRequest, useReleaseHotelInfoRequest } from "@ampm/api-client";
import type { HotelInfoRequestFullView } from "@ampm/core";
import { Button, Row, Stack, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { refusalOf } from "./info-request.refusal";
import { sectionsText } from "./info-requests.format";
import { RejectRequestConfirm } from "./reject-request-confirm";
import { ReopenRequestConfirm } from "./reopen-request-confirm";
import { RequestChangesSheet } from "./request-changes-sheet";
import { reviewActionsFor } from "./review-moves";

/** The moves that open a sheet (the one-tap claim and release do not). */
export type ReviewMove = "requestChanges" | "reject" | "reopen";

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
    <Button size="lg" fullWidth loading={claim.isPending} onPress={run} testID="review-claim">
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
    <Button
      variant="link"
      size="sm"
      loading={release.isPending}
      onPress={run}
      testID="review-release"
    >
      Let someone else read it
    </Button>
  );
}

interface MoveButtonsProps {
  readonly allowed: ReturnType<typeof reviewActionsFor>;
  readonly request: HotelInfoRequestFullView;
  readonly onOpen: (move: ReviewMove) => void;
}

/** The moves the status allows: the one that hands the form back to the hotel as a button, the others as words. */
function MoveButtons({ allowed, request, onOpen }: MoveButtonsProps) {
  return (
    <Stack gap={2.5} testID="review-actions">
      {allowed.claim ? <ClaimButton request={request} /> : null}
      {allowed.requestChanges ? (
        <Button
          variant="secondary"
          fullWidth
          onPress={() => onOpen("requestChanges")}
          testID="review-request-changes"
        >
          Ask for changes
        </Button>
      ) : null}
      {allowed.reopen ? (
        <Button
          variant="secondary"
          fullWidth
          onPress={() => onOpen("reopen")}
          testID="review-reopen"
        >
          Open it again
        </Button>
      ) : null}
      {allowed.reject || allowed.release ? (
        <Row className="flex-wrap gap-x-5 gap-y-0">
          {allowed.reject ? (
            <Button
              variant="link"
              size="sm"
              onPress={() => onOpen("reject")}
              testID="review-reject"
            >
              Turn it down
            </Button>
          ) : null}
          {allowed.release ? <ReleaseButton request={request} /> : null}
        </Row>
      ) : null}
    </Stack>
  );
}

/** What the card says over its buttons, by where the form stands. */
function wordsOf(request: HotelInfoRequestFullView): {
  readonly title: string;
  readonly text: string;
} {
  if (request.status === "submitted")
    return {
      title: "They sent it back",
      text: `${sectionsText(request)} sections are done. Read it, then choose what to keep.`,
    };
  if (request.status === "in_review")
    return {
      title: "Not right yet?",
      text: "The hotel can change its answers and send the form again.",
    };
  return {
    title: "Something to change?",
    text: "The hotel can still change its answers if you open the form again.",
  };
}

export interface ReviewActionsProps {
  /** The request in the full view: only a holder of `hotels.info_requests.update` (SA, HT) gets it. */
  readonly request: HotelInfoRequestFullView;
  /** Opens a move's sheet (`ReviewMoveSheets`). */
  readonly onOpen: (move: ReviewMove) => void;
}

/**
 * The staff review's moves (plan §4.6, TW-100), each only where the status allows it (reviewActionsFor): on the page's
 * ivory card while nobody reads the form yet, with Start reading as its dark button; on a quiet panel after that, with
 * Ask for changes, Turn it down and handing it back, and Open it again for one already in the list. Nothing shows once
 * the status allows no move.
 *
 *   <ReviewActions request={request} onOpen={setMove} />
 */
export function ReviewActions({ request, onOpen }: ReviewActionsProps) {
  const allowed = reviewActionsFor(request.status);
  if (!Object.values(allowed).some(Boolean)) return null;
  const { title, text } = wordsOf(request);
  return (
    <Panel
      title={title}
      tone={allowed.claim ? "ivory" : "night"}
      testID={allowed.claim ? "review-waiting" : "review-moves"}
    >
      <Text className="pb-1.5">{text}</Text>
      <MoveButtons allowed={allowed} request={request} onOpen={onOpen} />
    </Panel>
  );
}

export interface ReviewMoveSheetsProps {
  readonly request: HotelInfoRequestFullView;
  /** The move whose sheet is open; null for none. */
  readonly move: ReviewMove | null;
  readonly onClose: () => void;
}

/**
 * The moves' sheets, drawn once outside the page's columns. They stay mounted while the status allows any move, so a
 * refresh of the request never cuts one off mid-step.
 *
 *   <ReviewMoveSheets request={request} move={move} onClose={() => setMove(null)} />
 */
export function ReviewMoveSheets({ request, move, onClose }: ReviewMoveSheetsProps) {
  if (!Object.values(reviewActionsFor(request.status)).some(Boolean)) return null;
  return (
    <>
      <RequestChangesSheet open={move === "requestChanges"} request={request} onClose={onClose} />
      <RejectRequestConfirm
        open={move === "reject"}
        requestId={request.id}
        reference={request.reference}
        onClose={onClose}
      />
      <ReopenRequestConfirm open={move === "reopen"} request={request} onClose={onClose} />
    </>
  );
}
