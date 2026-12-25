import { useNotOurHousehold } from "@ampm/api-client";
import { RSVP_FIND_ACTION } from "@ampm/core";

import { FormButton } from "@/components/form/form-button";

import type { OpenInvitation } from "./flow";
import { useRsvpCopy } from "./rsvp-copy";
import { NoticeCard } from "./rsvp-notice";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES, RSVP_STEPS } from "./rsvp-routes";
import type { KeptSession } from "./rsvp-session";
import { RsvpShell } from "./rsvp-shell";
import { useWhoForm } from "./use-who-form";
import { WhoFields } from "./who-fields";
import { WhoButton, WhoCheck } from "./who-parts";

export interface NotUsStepProps {
  readonly invitation: OpenInvitation;
  readonly session: KeptSession;
  readonly onHeld: () => void;
  readonly onBack: () => void;
}

/** Tells the RSVP team who they are instead. */
function useNotUs({ session, onHeld }: Pick<NotUsStepProps, "session" | "onHeld">) {
  const { flow } = useRsvpSite();
  const notUs = useNotOurHousehold();
  const onSuccess = () => {
    onHeld();
    flow.setSession(null);
  };
  const form = useWhoForm(RSVP_FIND_ACTION, (body, onError) =>
    notUs.mutate({ sessionToken: session.token, body }, { onSuccess, onError }),
  );
  return { ...form, isBusy: notUs.isPending };
}

/** "That's not us": who they are instead, for the RSVP team to find. Sending it lets go of the household shown. */
export function NotUsStep({ invitation, session, onHeld, onBack }: NotUsStepProps) {
  const copy = useRsvpCopy();
  const { form, botCheck, refused, isBusy } = useNotUs({ session, onHeld });
  const send = { words: copy.who.notUs, busyWords: copy.gone.sending, isBusy };
  return (
    <RsvpShell
      step={RSVP_STEPS.household}
      backTo={RSVP_ROUTES.welcome}
      headingId="rsvp-not-us"
      title={copy.who.title}
      lead={copy.who.notUsLead}
      wedding={invitation.wedding}
      form={form}
      foot={
        <div className="flex flex-col items-center gap-2.5 lg:max-w-lg">
          <WhoButton {...{ botCheck, refused }} {...send} />
          <span className="flex self-center">
            <FormButton variant="link" onClick={onBack}>
              {copy.steps.back}
            </FormButton>
          </span>
        </div>
      }
    >
      <div className="flex flex-col gap-4 lg:max-w-lg">
        {refused.notice ? <NoticeCard notice={refused.notice} /> : null}
        <WhoFields errors={refused.errors} />
        <WhoCheck botCheck={botCheck} />
      </div>
    </RsvpShell>
  );
}
