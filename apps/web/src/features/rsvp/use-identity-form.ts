import { useEffect, useState, type FormEvent } from "react";
import { useSendRsvpIdentity } from "@ampm/api-client";
import { RSVP_NOTICES } from "@ampm/core";
import { downscaledPhoto, useFocusFirstError } from "@ampm/web-forms";

import type { RsvpNotice } from "./flow";
import type { HouseholdPageProps } from "./household-gate";
import {
  faultFrom,
  IDENTITY_KIND,
  NO_IDENTITY,
  readIdentity,
  type IdentityErrors,
} from "./identity";
import { useRsvpCopy } from "./rsvp-copy";
import { useRsvpLanguage } from "./rsvp-language";
import { useIdentityDraft } from "./use-identity-draft";
import { useReplyRefused } from "./use-reply-refused";

/** A photo made smaller, so it goes over a phone's line; a PDF as it is. */
const prepared = (file: File): Promise<Blob> =>
  file.type.startsWith("image/") ? downscaledPhoto(file) : Promise.resolve(file);

/** The keyboard goes to the first thing to put right, the kinds too: radios can't be marked as wrong to be found. */
function useFocusFirstFault(tried: IdentityErrors) {
  const ref = useFocusFirstError(tried);
  useEffect(() => {
    // Only whose it is stands before the kinds.
    if (tried.kind === undefined || tried.guestId !== undefined) return;
    ref.current?.querySelector<HTMLInputElement>(`input[name="${IDENTITY_KIND}"]`)?.focus();
  }, [tried, ref]);
  return ref;
}

/**
 * Sending one ID after another (AC-10.9, D-393). What is filled in stays while something is put right, and is gone once
 * it is sent: the page never shows it again.
 *
 *   const { form, draft, errorOf, set, sent } = useIdentityForm(props);
 */
export function useIdentityForm({ household, sessionToken }: HouseholdPageProps) {
  const copy = useRsvpCopy();
  const { language } = useRsvpLanguage();
  const { mutateAsync } = useSendRsvpIdentity();
  const { notice, isOutdated, onError, say } = useReplyRefused(sessionToken);
  const { tried, setErrors, ...fields } = useIdentityDraft(household);
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState<Pick<RsvpNotice, "message"> | null>(null);
  const ref = useFocusFirstFault(tried);
  const { draft, set, person } = fields;

  const refused = (error: unknown) => {
    const fault = faultFrom(error);
    if (fault) setErrors({ file: copy.identity.faults[fault] });
    else onError(error);
  };
  const send = async () => {
    const { ready, errors } = readIdentity(draft, copy);
    setErrors(errors);
    setSent(null);
    if (ready === null || person === undefined) return;
    say(null);
    setIsSending(true);
    const body = { ...ready.body, noticeVersion: RSVP_NOTICES[language].version };
    await prepared(ready.file)
      .then((file) => mutateAsync({ sessionToken, body, file }))
      .then(() => {
        set(NO_IDENTITY);
        setSent({ message: copy.identity.got(person.name) });
      }, refused);
    setIsSending(false);
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isSending) void send();
  };
  return { ...fields, form: { ref, onSubmit }, notice, isOutdated, isSending, sent };
}

export type SendingIdentity = ReturnType<typeof useIdentityForm>;
