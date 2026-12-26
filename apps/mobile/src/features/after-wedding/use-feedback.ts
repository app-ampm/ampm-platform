import { useState } from "react";

import { useTellAmpm } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

interface Draft {
  readonly rating: number | null;
  readonly keepDoing: string;
  readonly mayQuote: boolean;
}

const EMPTY: Draft = { rating: null, keepDoing: "", mayQuote: false };

/**
 * What somebody of the family is about to tell AMPM, and the sending of it. It is sent once, so a press without a rating
 * sends nothing and says what is missing.
 *
 *   const { draft, set, ratingError, isSending, send } = useFeedback(wedding.id);
 */
export function useFeedback(projectId: string) {
  const tell = useTellAmpm(projectId);
  const toast = useToast();
  const [draft, setDraft] = useState(EMPTY);
  const [isTried, setTried] = useState(false);
  const { rating, keepDoing, mayQuote } = draft;
  const send = (): void => {
    setTried(true);
    if (rating === null) return;
    tell.mutate(
      { rating, keepDoing: textOrNull(withoutNul(keepDoing)), mayQuote },
      {
        onSuccess: () => toast.show({ title: "Thank you. AMPM has it.", tone: "success" }),
        onError: (error) =>
          toast.show({
            title: isAppError(error) ? error.message : "That didn’t reach AMPM. Try again.",
            tone: "danger",
          }),
      },
    );
  };
  return {
    draft,
    set: (change: Partial<Draft>): void => setDraft({ ...draft, ...change }),
    ratingError: isTried && rating === null ? "Choose one to five" : undefined,
    isSending: tell.isPending,
    send,
  };
}
