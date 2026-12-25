import { useSendRsvpReply } from "@ampm/api-client";
import { RSVP_NOTICES } from "@ampm/core";

import type { HouseholdPageProps } from "./household-gate";
import { replyOf } from "./reply";
import { afterSending } from "./rsvp-draft";
import { useRsvpLanguage } from "./rsvp-language";
import { useRsvpSite } from "./rsvp-provider";
import { useReplyRefused, type ReplyRefused } from "./use-reply-refused";

/** What the check before sending shows of the send. */
export interface SendingReply extends Pick<ReplyRefused, "notice" | "isOutdated"> {
  readonly send: () => void;
  readonly isSending: boolean;
}

/**
 * Sends the reply. It goes once: the same answers sent again, by a double press or over a bad line, are the same reply
 * (AC-26.1), and a refusal keeps every answer. When the household or its invitation has changed meanwhile, the page
 * reads it again and says so; a reply that was sent already leads to what was sent.
 *
 *   const { send, isSending, notice } = useSendReply(props);
 */
export function useSendReply({ household, sessionToken }: HouseholdPageProps): SendingReply {
  const { language } = useRsvpLanguage();
  const { draft, edit } = useRsvpSite();
  const { mutateAsync, isPending } = useSendRsvpReply();
  const { notice, isOutdated, onError, say } = useReplyRefused(sessionToken);
  const send = () => {
    const sendId = draft.sendId ?? crypto.randomUUID();
    edit((from) => ({ ...from, sendId }));
    say(null);
    const noticeVersion = RSVP_NOTICES[language].version;
    const body = replyOf(household, draft, { sendId, noticeVersion });
    // A promise, not the call's own handlers: the page is gone as soon as the household says it is sent.
    mutateAsync({ sessionToken, body }).then(() => edit(afterSending), onError);
  };
  return { send, isSending: isPending, notice, isOutdated };
}
