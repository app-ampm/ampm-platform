import { useState } from "react";

import { useGuestBatchCheck, useSendGuestBatch, useTryGuestBatch } from "@ampm/api-client";
import {
  isAppError,
  type GuestBatch,
  type GuestBatchInput,
  type InvitationListItem,
} from "@ampm/core";
import { useToast } from "@ampm/ui";

import { useMinute } from "@/features/inbox/use-minute";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { momentWords, reachedHomes } from "./guest-messages.format";
import { ALL, draftFor, requestFrom, timeFaults, type NextBatchDraft } from "./next-batch";

const messageOf = (error: Error): string =>
  isAppError(error) ? error.message : "That didn’t reach us. Try again.";

/** Sends the message to whoever asks, by email, in the words of one side. */
function useSendToMe(projectId: string) {
  const { mutate, isPending } = useTryGuestBatch(projectId);
  const toast = useToast();
  return {
    isPending,
    send: (body: Parameters<typeof mutate>[0]): void => {
      if (isPending) return;
      mutate(body, {
        onSuccess: () =>
          void toast.show({ title: "It’s on its way to your email", tone: "success" }),
        onError: (error) => void toast.show({ title: messageOf(error), tone: "danger" }),
      });
    },
  };
}

/** What the batch would do as it stands, as the server counts it, and whether it may go. */
function useCount(projectId: string, request: GuestBatchInput | null, isSideKnown: boolean) {
  const { data, error, isError, isFetching, isPlaceholderData } = useGuestBatchCheck(
    projectId,
    request,
  );
  if (request === null)
    return { check: undefined, refusal: null, isCounting: false, canSend: false };
  const needsSide = (data?.needSide ?? 0) > 0 && !isSideKnown;
  return {
    /** What it would do; undefined until it is counted, or while the choices are not whole. */
    check: data,
    /** The server's reason for refusing it as it stands. */
    refusal: error ? messageOf(error) : null,
    isCounting: isFetching,
    canSend:
      data !== undefined && reachedHomes(data) > 0 && !needsSide && !isError && !isPlaceholderData,
  };
}

interface Sending {
  readonly projectId: string;
  readonly invitation: InvitationListItem;
  readonly request: GuestBatchInput | null;
  readonly onSent: (batch: GuestBatch) => void;
}

/** What somebody is told once a batch is asked for: that it goes, or when. */
const sentWords = ({ state, sendAt }: GuestBatch, title: string): string =>
  state === "scheduled" ? `It goes ${momentWords(sendAt, new Date())}` : `${title} is on its way`;

/** The question before it goes, and the going. */
function useSending({ projectId, invitation, request, onSent }: Sending) {
  const [isAsking, setAsking] = useState(false);
  const sending = useSendGuestBatch(projectId);
  const change = useSheetChange(() => setAsking(false));
  return {
    isAsking,
    ask: () => setAsking(true),
    close: () => setAsking(false),
    isSending: sending.isPending,
    send: (): void => {
      if (request === null || sending.isPending) return;
      change(sending, request, (batch) => {
        onSent(batch);
        return { title: sentWords(batch, invitation.title), tone: "success" };
      });
    },
  };
}

/**
 * The next batch as somebody puts it together: what they chose, what it would do, and the sending of it. What it would
 * do is counted by the server each time a choice changes.
 *
 *   const form = useNextBatch(projectId, invitation, (batch) => router.replace(sentBatchHref(projectId, batch.id)));
 */
export function useNextBatch(
  projectId: string,
  invitation: InvitationListItem,
  onSent: (batch: GuestBatch) => void,
) {
  const now = useMinute();
  const [draft, setDraft] = useState(() => draftFor(invitation));
  const request = requestFrom(invitation.id, draft, now);
  const sending = useSending({ projectId, invitation, request, onSent });
  const toMe = useSendToMe(projectId);
  return {
    ...useCount(projectId, request, draft.othersRead !== null),
    ...sending,
    draft,
    patch: (next: Partial<NextBatchDraft>): void => setDraft((prev) => ({ ...prev, ...next })),
    faults: timeFaults(draft, now),
    /** Whether every choice is made; its time is what can be missing. */
    isWhole: request !== null,
    isTrying: toMe.isPending,
    /** Sends it to whoever fills the form in, in the words that `side` reads. */
    sendToMe: (side: "bride" | "groom"): void =>
      toMe.send({
        invitationId: invitation.id,
        language: draft.language === ALL ? "en" : draft.language,
        side,
      }),
  };
}

export type NextBatchForm = ReturnType<typeof useNextBatch>;
