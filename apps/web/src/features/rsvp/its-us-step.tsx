import { useRouter } from "next/navigation";
import { useConfirmHousehold } from "@ampm/api-client";

import { FormButton } from "@/components/form/form-button";

import type { OpenInvitation } from "./flow";
import { FoundCard } from "./found-card";
import { useRsvpCopy } from "./rsvp-copy";
import { NoticeCard } from "./rsvp-notice";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES } from "./rsvp-routes";
import type { KeptSession } from "./rsvp-session";
import { RsvpShell } from "./rsvp-shell";
import { StepButtons } from "./step-buttons";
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

/** The two answers to "Is this you?", on the card of the household. */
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
    <div className="flex flex-col gap-2.5">
      <FormButton onClick={onYes} isBusy={isOpening}>
        {isOpening ? household.confirming : household.yes}
      </FormButton>
      <FormButton variant="secondary" size="lg" isWide onClick={onNotUs}>
        {household.notUs}
      </FormButton>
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
      step="household"
      headingId="rsvp-its-us"
      title={household.title}
      wedding={invitation.wedding}
      foot={<StepButtons backTo={RSVP_ROUTES.welcome} />}
    >
      {notice ? <NoticeCard notice={notice} /> : null}
      <FoundCard household={session.household}>
        <YesOrNo onYes={() => yes(session)} {...{ onNotUs, isOpening }} />
      </FoundCard>
    </RsvpShell>
  );
}
