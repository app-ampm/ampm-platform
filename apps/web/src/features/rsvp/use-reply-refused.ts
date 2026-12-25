import { useState } from "react";
import { useRsvpHousehold } from "@ampm/api-client";
import { isAppError, rsvpReplyRefusalOf } from "@ampm/core";

import type { RsvpNotice } from "./flow";
import { useRsvpCopy } from "./rsvp-copy";
import { useRefused } from "./use-refused";

export interface ReplyRefused {
  readonly notice: RsvpNotice | null;
  /** The page itself is older than AMPM's words: it has to be opened again before anything can be sent. */
  readonly isOutdated: boolean;
  readonly onError: (error: unknown) => void;
  /** Says something of the page's own in the notice's place, or takes it away. */
  readonly say: (message: string | null) => void;
}

/**
 * Why a reply, or what is told after it, was refused. When the household or its invitation has changed meanwhile, the
 * page reads it again and says so.
 *
 *   const { notice, onError } = useReplyRefused(sessionToken);
 *   tell.mutate({ sessionToken, body }, { onError });
 */
export function useReplyRefused(sessionToken: string): ReplyRefused {
  const { said } = useRsvpCopy();
  const { refetch } = useRsvpHousehold(sessionToken);
  const { refused, onError } = useRefused();
  const [own, setOwn] = useState<Pick<ReplyRefused, "notice" | "isOutdated"> | null>(null);
  return {
    notice: own?.notice ?? refused.notice,
    isOutdated: own?.isOutdated ?? false,
    say: (message) =>
      setOwn(message === null ? null : { notice: { message, retryAt: null }, isOutdated: false }),
    onError: (error) => {
      const reason = isAppError(error) ? rsvpReplyRefusalOf(error) : null;
      if (reason === null || !isAppError(error)) return onError(error);
      setOwn({
        notice: { message: said(error.message), retryAt: null },
        isOutdated: reason === "notice",
      });
      if (reason !== "notice") void refetch();
    },
  };
}
