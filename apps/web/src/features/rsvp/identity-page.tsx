"use client";

import { FormButton } from "@/components/form/form-button";
import { WaitButton } from "@/components/form/wait-button";

import { HouseholdGate, type HouseholdPageProps } from "./household-gate";
import {
  ConsentField,
  KindFields,
  NumberFields,
  PictureField,
  WhoseField,
} from "./identity-fields";
import { IdentityList } from "./identity-list";
import { useRsvpCopy } from "./rsvp-copy";
import { NoticeCard } from "./rsvp-notice";
import { RSVP_ROUTES } from "./rsvp-routes";
import { RsvpShell } from "./rsvp-shell";
import { StepButtons } from "./step-buttons";
import { useIdentityForm, type SendingIdentity } from "./use-identity-form";
import { useSendTo } from "./use-send-to";

function SendFoot({
  notice,
  isOutdated,
  isSending,
}: Pick<SendingIdentity, "notice" | "isOutdated" | "isSending">) {
  const { identity, check, errors } = useRsvpCopy();
  return (
    <StepButtons backTo={RSVP_ROUTES.done}>
      {isOutdated ? (
        <FormButton onClick={() => window.location.reload()}>{check.openAgain}</FormButton>
      ) : (
        <WaitButton
          type="submit"
          isBusy={isSending}
          retryAt={notice?.retryAt ?? null}
          words={identity.send}
          busyWords={identity.sending}
          waitWords={errors.retryIn}
        />
      )}
    </StepButtons>
  );
}

function Identity(props: HouseholdPageProps) {
  const { household } = props;
  const { identity } = useRsvpCopy();
  const identityForm = useIdentityForm(props);
  const { form, asked, due, notice, sent } = identityForm;
  useSendTo(due.length === 0 ? RSVP_ROUTES.done : null);
  return (
    <RsvpShell
      backTo={RSVP_ROUTES.done}
      headingId="rsvp-identity"
      title={identity.title}
      lead={identity.lead}
      household={household.name}
      wedding={household.wedding}
      form={form}
      foot={<SendFoot {...identityForm} />}
    >
      {notice ? <NoticeCard notice={notice} /> : null}
      {sent && due.length > 0 ? <NoticeCard isGood notice={sent} /> : null}
      {asked.length > 1 ? <IdentityList people={asked} /> : null}
      <div className="flex flex-col gap-5 lg:max-w-2xl">
        <WhoseField {...identityForm} />
        <KindFields {...identityForm} />
        <NumberFields {...identityForm} />
        <PictureField {...identityForm} />
        <ConsentField {...identityForm} />
      </div>
    </RsvpShell>
  );
}

/** An ID for the hotel, sent once the reply is in and only where the wedding needs one (AC-10.9, D-393). */
export function RsvpIdentityPage() {
  return <HouseholdGate reply="sent">{(props) => <Identity {...props} />}</HouseholdGate>;
}
