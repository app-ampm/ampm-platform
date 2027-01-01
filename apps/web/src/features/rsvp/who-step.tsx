import { useFindInvitation } from "@ampm/api-client";
import { RSVP_FIND_ACTION, rsvpNotUsRequest, type RsvpCodeSent } from "@ampm/core";

import type { OpenInvitation } from "./flow";
import { FoundCard } from "./found-card";
import { useItsUs, YesOrNo } from "./its-us-step";
import { useRsvpCopy } from "./rsvp-copy";
import { NoticeCard } from "./rsvp-notice";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES } from "./rsvp-routes";
import { RsvpShell } from "./rsvp-shell";
import { StepButtons } from "./step-buttons";
import { useWhoForm } from "./use-who-form";
import { WhoFields } from "./who-fields";
import { WhoButton, WhoCheck, type WhoButtonProps } from "./who-parts";

export interface WhoStepProps {
  readonly invitation: OpenInvitation;
  /** A code is on its way to this number, if it is on the list. */
  readonly onSent: (sent: RsvpCodeSent, phone: string) => void;
  readonly onNotUs: () => void;
  /** The household on the page was found just now, by the code. */
  readonly isNew: boolean;
}

/** Asks for the code of a name and a number. */
function useFind({ invitation, onSent }: Pick<WhoStepProps, "invitation" | "onSent">) {
  const find = useFindInvitation();
  const who = useWhoForm(RSVP_FIND_ACTION, (claim, onError) =>
    find.mutate(
      { token: invitation.secret, ...claim },
      {
        // As the API read the number, so whoever mistyped it sees where the code went.
        onSuccess: (sent) => onSent(sent, rsvpNotUsRequest.parse(claim).phone),
        onError,
      },
    ),
  );
  return { ...who, isFinding: find.isPending };
}

/** "Find my invitation", while nobody is found; then the card has the page's buttons. */
function FindFoot({
  isFound,
  ...button
}: Pick<WhoButtonProps, "botCheck" | "refused" | "isBusy"> & { readonly isFound: boolean }) {
  const { who } = useRsvpCopy();
  return (
    <StepButtons backTo={RSVP_ROUTES.welcome}>
      {isFound ? null : <WhoButton {...button} words={who.find} busyWords={who.finding} />}
    </StepButtons>
  );
}

/**
 * A link that many hold asks who somebody is, and shows the household their code opened under what they typed
 * (ARsvpWho). Changing the name or the number lets go of it, so the two always belong together.
 */
export function WhoStep({ invitation, onSent, onNotUs, isNew }: WhoStepProps) {
  const { who } = useRsvpCopy();
  const { flow } = useRsvpSite();
  const { session } = flow.state;
  const { form, botCheck, refused, isFinding } = useFind({ invitation, onSent });
  const { yes, isOpening, notice } = useItsUs();
  const said = refused.notice ?? notice;
  return (
    <RsvpShell
      step="household"
      headingId="rsvp-who"
      title={who.title}
      lead={who.lead(invitation.side)}
      wedding={invitation.wedding}
      form={form}
      foot={<FindFoot {...{ botCheck, refused }} isBusy={isFinding} isFound={session !== null} />}
    >
      <div className="flex max-w-lg flex-col gap-5">
        {said ? <NoticeCard notice={said} /> : null}
        <WhoFields
          errors={refused.errors}
          onChange={() => (session === null ? undefined : flow.setSession(null))}
        />
        {session === null ? (
          <WhoCheck botCheck={botCheck} />
        ) : (
          <FoundCard household={session.household} isNew={isNew}>
            <YesOrNo onYes={() => yes(session)} {...{ onNotUs, isOpening }} />
          </FoundCard>
        )}
      </div>
    </RsvpShell>
  );
}
