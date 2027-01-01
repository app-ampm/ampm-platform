import { useEffect, useState } from "react";
import { useAskForNewLink } from "@ampm/api-client";
import { RSVP_NEW_LINK_ACTION, type RsvpContact } from "@ampm/core";

import { FormButton } from "@/components/form/form-button";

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

/** Who asks for the new link: the team sends it to the number the family gave, never to one typed here. */
function NewLink({
  secret,
  contact,
  onAsked,
}: Pick<Gone, "secret" | "contact"> & {
  readonly onAsked: () => void;
}) {
  const { gone } = useRsvpCopy();
  const ask = useAskForNewLink();
  const { form, botCheck, refused } = useWhoForm(RSVP_NEW_LINK_ACTION, (claim, onError) =>
    ask.mutate({ token: secret, ...claim }, { onSuccess: onAsked, onError }),
  );
  // The button that opened it is gone: focus goes on to its first field.
  useEffect(() => form.ref.current?.querySelector("input")?.focus(), [form.ref]);
  return (
    <PictureSheet
      picture="tree"
      headingId="rsvp-new-link"
      title={gone.ask}
      lead={gone.askLead}
      isShort
    >
      <form {...form} noValidate className="flex w-full max-w-lg flex-col gap-5">
        {refused.notice ? <NoticeCard notice={refused.notice} /> : null}
        <WhoFields errors={refused.errors} />
        <WhoCheck botCheck={botCheck} />
        <div className="flex max-w-full flex-col lg:w-80">
          <WhoButton
            {...{ botCheck, refused }}
            words={gone.send}
            busyWords={gone.sending}
            isBusy={ask.isPending}
          />
        </div>
      </form>
      <ContactCard contact={contact} isSecondWay />
      <ReadInOther />
    </PictureSheet>
  );
}

/** Said once the team has been told. */
function Asked({ contact }: { readonly contact: RsvpContact | null }) {
  const { gone } = useRsvpCopy();
  return (
    <PictureSheet picture="tree" headingId="rsvp-asked" title={gone.askedTitle} lead={gone.asked}>
      <ContactCard contact={contact} />
      <ReadInOther />
    </PictureSheet>
  );
}

/**
 * GR-08, a link that no longer opens (ARsvpGone, ARsvpNewLink): why, a new one for whoever's was replaced or is too old, and the
 * RSVP team's number. It says nothing of the wedding, since anybody may hold an old link.
 *
 *   <LinkGone kind="gone" secret={secret} state="expired" contact={contact} />
 */
export function LinkGone({ secret, state, contact }: Gone) {
  const { gone } = useRsvpCopy();
  const [step, setStep] = useState<"told" | "asking" | "asked">("told");
  if (step === "asked") return <Asked contact={contact} />;
  if (step === "asking")
    return <NewLink {...{ secret, contact }} onAsked={() => setStep("asked")} />;
  const mayAsk = state === "expired" || state === "stopped";
  return (
    <PictureSheet picture="tree" headingId="rsvp-gone" title={gone.title} lead={gone.body[state]}>
      {mayAsk ? (
        <div className="flex w-full max-w-full flex-col lg:w-80">
          <FormButton onClick={() => setStep("asking")}>{gone.ask}</FormButton>
        </div>
      ) : null}
      <ContactCard contact={contact} isSecondWay={mayAsk} />
      <ReadInOther />
    </PictureSheet>
  );
}
