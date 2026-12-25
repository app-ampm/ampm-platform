import { useEffect, useState } from "react";
import { useAskForNewLink } from "@ampm/api-client";
import { RSVP_NEW_LINK_ACTION, type RsvpContact } from "@ampm/core";
import { textStyles } from "@ampm/ui/styles";

import { FormButton } from "@/components/form/form-button";
import { StepHeading } from "@/components/form/step-heading";

import { ContactCard } from "./contact-card";
import type { RsvpPhase } from "./flow";
import { ReadInOther } from "./language-switch";
import { PictureSheet } from "./picture-sheet";
import { useRsvpCopy } from "./rsvp-copy";
import { NoticeCard } from "./rsvp-notice";
import { useWhoForm } from "./use-who-form";
import { WhoFields } from "./who-fields";
import { WhoButton, WhoCheck } from "./who-parts";

type Gone = Extract<RsvpPhase, { readonly kind: "gone" }>;

const HEADING = "rsvp-gone";

/** Who asks for the new link: the team sends it to the number the family gave, never to one typed here. */
function NewLinkForm({
  secret,
  onAsked,
}: {
  readonly secret: string;
  readonly onAsked: () => void;
}) {
  const { gone } = useRsvpCopy();
  const ask = useAskForNewLink();
  const { form, botCheck, refused } = useWhoForm(RSVP_NEW_LINK_ACTION, (claim, onError) =>
    ask.mutate({ token: secret, ...claim }, { onSuccess: onAsked, onError }),
  );
  // The button that opened the form is gone: focus goes on to its first field.
  useEffect(() => form.ref.current?.querySelector("input")?.focus(), [form.ref]);
  return (
    <form {...form} noValidate className="flex flex-col gap-4">
      <p className={textStyles({ tone: "body" })}>{gone.askLead}</p>
      {refused.notice ? <NoticeCard notice={refused.notice} /> : null}
      <WhoFields errors={refused.errors} />
      <WhoCheck botCheck={botCheck} />
      <WhoButton
        {...{ botCheck, refused }}
        words={gone.send}
        busyWords={gone.sending}
        isBusy={ask.isPending}
      />
    </form>
  );
}

/** Said once the team has been told. */
function Asked({ contact }: { readonly contact: RsvpContact | null }) {
  const { gone } = useRsvpCopy();
  return (
    <PictureSheet city={undefined} headingId="rsvp-asked" align="start">
      <StepHeading id="rsvp-asked" title={gone.askedTitle} />
      <p className={textStyles({ tone: "body" })}>{gone.asked}</p>
      <ContactCard contact={contact} />
      <ReadInOther />
    </PictureSheet>
  );
}

/**
 * GR-08, a link that no longer opens (Rsvp-Problem): why, a new one for whoever's was replaced or is too old, and the
 * RSVP team's number. It says nothing of the wedding, since anybody may hold an old link.
 *
 *   <LinkGone kind="gone" secret={secret} state="expired" contact={contact} />
 */
export function LinkGone({ secret, state, contact }: Gone) {
  const { gone } = useRsvpCopy();
  const [step, setStep] = useState<"told" | "asking" | "asked">("told");
  if (step === "asked") return <Asked contact={contact} />;
  const mayAsk = state === "expired" || state === "stopped";
  return (
    <PictureSheet city={undefined} headingId={HEADING} align="start">
      <StepHeading id={HEADING} title={gone.title} />
      <p className={textStyles({ tone: "muted" })}>{gone.body[state]}</p>
      {step === "asking" ? (
        <NewLinkForm secret={secret} onAsked={() => setStep("asked")} />
      ) : mayAsk ? (
        <FormButton onClick={() => setStep("asking")}>{gone.ask}</FormButton>
      ) : null}
      <ContactCard contact={contact} isSecondWay={mayAsk} />
      <ReadInOther />
    </PictureSheet>
  );
}
