import { useRouter } from "next/navigation";
import { useConfirmHousehold } from "@ampm/api-client";

import { FormButton } from "@/components/form/form-button";

import type { OpenInvitation } from "./flow";
import { FoundCard } from "./found-card";
import { useRsvpCopy } from "./rsvp-copy";
import { NoticeCard } from "./rsvp-notice";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES, RSVP_STEPS } from "./rsvp-routes";
import type { KeptSession } from "./rsvp-session";
import { RsvpShell } from "./rsvp-shell";
import { useRefused } from "./use-refused";

/**
 * "Yes, that's us" and what it opens. Said once already, on the way back through the pages, it isn't asked again.
 *
 *   const { yes, isOpening, notice } = useItsUs();
 */
export function useItsUs() {
  const router = useRouter();
  const { flow } = useRsvpSite();
  const confirm = useConfirmHousehold();
  const { refused, onError } = useRefused();
  const yes = (session: KeptSession) => {
    if (session.isConfirmed) return router.push(RSVP_ROUTES.coming);
    return confirm.mutate(session.token, {
      onSuccess: () => {
        flow.setSession({ ...session, isConfirmed: true });
        router.push(RSVP_ROUTES.coming);
      },
      onError,
    });
  };
  return { yes, isOpening: confirm.isPending, notice: refused.notice };
}

/** The two answers to "Is this you?". */
export function YesOrNo({
  onYes,
  onNotUs,
  isOpening,
}: {
  readonly onYes: () => void;
  readonly onNotUs: () => void;
  readonly isOpening: boolean;
}) {
  const { household } = useRsvpCopy();
  return (
    <div className="flex flex-col items-center gap-2.5 lg:max-w-lg">
      <FormButton onClick={onYes} isBusy={isOpening}>
        {isOpening ? household.confirming : household.yes}
      </FormButton>
      <span className="flex self-center">
        <FormButton variant="link" onClick={onNotUs}>
          {household.notUs}
        </FormButton>
      </span>
    </div>
  );
}

export interface ItsUsStepProps {
  readonly invitation: OpenInvitation;
  readonly session: KeptSession;
  readonly onNotUs: () => void;
}

/** A household's own link: only whether it is theirs is left to ask. */
export function ItsUsStep({ invitation, session, onNotUs }: ItsUsStepProps) {
  const { household } = useRsvpCopy();
  const { yes, isOpening, notice } = useItsUs();
  return (
    <RsvpShell
      step={RSVP_STEPS.household}
      backTo={RSVP_ROUTES.welcome}
      headingId="rsvp-its-us"
      title={household.title}
      wedding={invitation.wedding}
      foot={<YesOrNo onYes={() => yes(session)} {...{ onNotUs, isOpening }} />}
    >
      {notice ? <NoticeCard notice={notice} /> : null}
      <div className="lg:max-w-lg">
        <FoundCard household={session.household} />
      </div>
    </RsvpShell>
  );
}
