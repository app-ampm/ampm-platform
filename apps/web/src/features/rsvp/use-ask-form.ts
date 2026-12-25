import type { FormEvent } from "react";
import { useAskRsvpTeam } from "@ampm/api-client";
import { rsvpAskRequest, type GuestAnswerBy } from "@ampm/core";
import { useFocusFirstError } from "@ampm/web-forms";

import { useRsvpCopy } from "./rsvp-copy";
import { EMPTY_DRAFT, type Asking } from "./rsvp-draft";
import { useRsvpSite } from "./rsvp-provider";
import { useRefused } from "./use-refused";

/**
 * A message to the RSVP team (GR-09), kept in the tab until it is sent.
 *
 *   const { form, asking, set, refused, isSending } = useAskForm(sessionToken, (by) => showSent(by));
 */
export function useAskForm(sessionToken: string, onSent: (by: GuestAnswerBy) => void) {
  const { ask: copy, said } = useRsvpCopy();
  const { draft, edit } = useRsvpSite();
  const { mutate, isPending } = useAskRsvpTeam();
  const { refused, onError, setErrors } = useRefused(["message"]);
  const ref = useFocusFirstError(refused.errors);
  const { ask: asking } = draft;
  const set = (change: Partial<Asking>) =>
    edit((from) => ({ ...from, ask: { ...from.ask, ...change } }));
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const body = rsvpAskRequest.safeParse(asking);
    if (!body.success) {
      const [issue] = body.error.issues;
      return setErrors({
        message: asking.message.trim() === "" || !issue ? copy.messageMissing : said(issue.message),
      });
    }
    return mutate(
      { sessionToken, body: body.data },
      {
        onSuccess: () => {
          edit((from) => ({ ...from, ask: EMPTY_DRAFT.ask }));
          onSent(body.data.answerBy);
        },
        onError,
      },
    );
  };
  return { form: { ref, onSubmit }, asking, set, refused, isSending: isPending };
}

export type AskForm = ReturnType<typeof useAskForm>;
