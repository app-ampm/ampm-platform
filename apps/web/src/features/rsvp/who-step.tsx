import { useState } from "react";
import { useFindInvitation } from "@ampm/api-client";
import { RSVP_FIND_ACTION } from "@ampm/core";

import type { OpenInvitation } from "./flow";
import { FoundCard } from "./found-card";
import { useItsUs, YesOrNo } from "./its-us-step";
import { useRsvpCopy } from "./rsvp-copy";
import { NoticeCard } from "./rsvp-notice";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES, RSVP_STEPS } from "./rsvp-routes";
import { sessionOf } from "./rsvp-session";
import { RsvpShell } from "./rsvp-shell";
import { useWhoForm } from "./use-who-form";
import { WhoFields } from "./who-fields";
import { WhoButton, WhoCheck, type WhoButtonProps } from "./who-parts";

export interface WhoStepProps {
  readonly invitation: OpenInvitation;
  readonly onHeld: () => void;
  readonly onNotUs: () => void;
}

/** Looks for the household of a name and a number, and keeps the one that is found. */
function useFind({ invitation, onHeld }: Pick<WhoStepProps, "invitation" | "onHeld">) {
  const { flow } = useRsvpSite();
  const [isNew, setNew] = useState(false);
  const find = useFindInvitation();
  const who = useWhoForm(RSVP_FIND_ACTION, (claim, onError) =>
    find.mutate(
      { token: invitation.secret, ...claim },
      {
        onSuccess: (answer) => {
          if (answer.result !== "found") return onHeld();
          setNew(true);
          return flow.setSession(sessionOf(answer));
        },
        onError,
      },
    ),
  );
  return { ...who, isFinding: find.isPending, isNew };
}

/** "Find my invitation", while nobody is found. */
function FindButton(props: Pick<WhoButtonProps, "botCheck" | "refused" | "isBusy">) {
  const { who } = useRsvpCopy();
  return (
    <div className="flex flex-col lg:max-w-lg">
      <WhoButton {...props} words={who.find} busyWords={who.finding} />
    </div>
  );
}

/**
 * A link that many hold asks who somebody is, and shows the household it found under what they typed
 * (Rsvp-2-Household). Changing the name or the number lets go of it, so the two always belong together.
 */
export function WhoStep({ invitation, onHeld, onNotUs }: WhoStepProps) {
  const { who } = useRsvpCopy();
  const { flow } = useRsvpSite();
  const { session } = flow.state;
  const { form, botCheck, refused, isFinding, isNew } = useFind({ invitation, onHeld });
  const { yes, isOpening, notice } = useItsUs();
  const said = refused.notice ?? notice;
  return (
    <RsvpShell
      step={RSVP_STEPS.household}
      backTo={RSVP_ROUTES.welcome}
      headingId="rsvp-who"
      title={who.title}
      lead={who.lead(invitation.side)}
      wedding={invitation.wedding}
      form={form}
      foot={
        session === null ? (
          <FindButton {...{ botCheck, refused }} isBusy={isFinding} />
        ) : (
          <YesOrNo onYes={() => yes(session)} {...{ onNotUs, isOpening }} />
        )
      }
    >
      <div className="flex flex-col gap-4 lg:max-w-lg">
        {said ? <NoticeCard notice={said} /> : null}
        <WhoFields
          errors={refused.errors}
          onChange={() => (session === null ? undefined : flow.setSession(null))}
        />
        {session === null ? (
          <WhoCheck botCheck={botCheck} />
        ) : (
          <FoundCard household={session.household} isNew={isNew} />
        )}
      </div>
    </RsvpShell>
  );
}
