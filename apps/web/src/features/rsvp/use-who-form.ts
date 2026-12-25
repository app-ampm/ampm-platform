import type { FormEvent } from "react";
import { useFocusFirstError } from "@ampm/web-forms";
import type { RsvpNotUsRequestInput } from "@ampm/core";

import { useBotCheck } from "@/components/bot-check/use-bot-check";

import { useRsvpCopy } from "./rsvp-copy";
import { useRsvpSite } from "./rsvp-provider";
import { useRefused } from "./use-refused";
import { WHO_FIELDS, whoStep } from "./who.form";

/** The bot check of whichever page asks who somebody is: one of them is on screen at a time. */
export const WHO_BOT_CHECK_ID = "rsvp-bot-check";

/** Sends what was typed, and hands a refusal back. */
export type SendWho = (claim: RsvpNotUsRequestInput, onError: (error: unknown) => void) => void;

/**
 * The form that asks who somebody is, with its bot check: what a press sends, what is wrong with a field, and what it
 * was refused with. A bot check's token is good for one call, so the next check starts with every send.
 *
 *   const form = useWhoForm(RSVP_FIND_ACTION, (claim, onError) => find.mutate({ token, ...claim }, { onError }));
 */
export function useWhoForm(action: string, send: SendWho) {
  const { said } = useRsvpCopy();
  const { draft, siteKey } = useRsvpSite();
  const botCheck = useBotCheck(siteKey, { action, theme: "light" });
  const { refused, onError, setErrors } = useRefused(WHO_FIELDS);
  const ref = useFocusFirstError(refused.errors);
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    // Enter in a field, before the check has passed.
    if (botCheck.token === null) return;
    const step = whoStep(draft.who, botCheck.token);
    if (step.kind === "invalid") {
      const named = Object.entries(step.errors).map(([field, words]) => [field, said(words)]);
      return setErrors(Object.fromEntries(named));
    }
    setErrors({});
    botCheck.reset();
    send(step.claim, onError);
  };
  return { form: { ref, onSubmit }, botCheck, refused };
}

export type WhoForm = ReturnType<typeof useWhoForm>;
