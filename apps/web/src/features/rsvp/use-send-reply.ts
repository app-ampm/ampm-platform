import { useState } from "react";
import { useRsvpHousehold, useSendRsvpReply } from "@ampm/api-client";
import { isAppError, RSVP_NOTICES, rsvpReplyRefusalOf } from "@ampm/core";

import type { RsvpNotice } from "./flow";
import type { HouseholdPageProps } from "./household-gate";
import { replyOf } from "./reply";
import { useRsvpCopy } from "./rsvp-copy";
import { afterSending } from "./rsvp-draft";
import { useRsvpLanguage } from "./rsvp-language";
import { useRsvpSite } from "./rsvp-provider";
import { useRefused } from "./use-refused";

/** What the check before sending shows of the send. */
export interface SendingReply {
  readonly send: () => void;
  readonly isSending: boolean;
  readonly notice: RsvpNotice | null;
  /** The page itself is older than AMPM's words: it has to be opened again before anything can be sent. */
  readonly isOutdated: boolean;
}

/**
 * Sends the reply. It goes once: the same answers sent again, by a double press or over a bad line, are the same reply
 * (AC-26.1), and a refusal keeps every answer. When the household or its invitation has changed meanwhile, the page
 * reads it again and says so; a reply that was sent already leads to what was sent.
 *
 *   const { send, isSending, notice } = useSendReply(props);
 */
export function useSendReply({ household, sessionToken }: HouseholdPageProps): SendingReply {
  const { said } = useRsvpCopy();
  const { language } = useRsvpLanguage();
  const { draft, edit } = useRsvpSite();
  const { mutateAsync, isPending } = useSendRsvpReply();
  const { refetch } = useRsvpHousehold(sessionToken);
  const { refused, onError } = useRefused();
  const [stale, setStale] = useState<Pick<SendingReply, "notice" | "isOutdated"> | null>(null);

  const fail = (error: unknown) => {
    const reason = isAppError(error) ? rsvpReplyRefusalOf(error) : null;
    if (reason === null || !isAppError(error)) return onError(error);
    setStale({
      notice: { message: said(error.message), retryAt: null },
      isOutdated: reason === "notice",
    });
    if (reason !== "notice") void refetch();
  };
  const send = () => {
    const sendId = draft.sendId ?? crypto.randomUUID();
    edit((from) => ({ ...from, sendId }));
    setStale(null);
    const noticeVersion = RSVP_NOTICES[language].version;
    const body = replyOf(household, draft, { sendId, noticeVersion });
    // A promise, not the call's own handlers: the page is gone as soon as the household says it is sent.
    mutateAsync({ sessionToken, body }).then(() => edit(afterSending), fail);
  };
  return {
    send,
    isSending: isPending,
    notice: stale?.notice ?? refused.notice,
    isOutdated: stale?.isOutdated ?? false,
  };
}
