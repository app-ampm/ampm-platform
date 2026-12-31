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
      <div className="flex flex-col gap-7 xl:flex-row xl:items-start xl:gap-12">
        {asked.length > 1 ? (
          <div className="min-w-0 xl:w-1/3">
            <IdentityList people={asked} />
          </div>
        ) : null}
        <div className="flex min-w-0 max-w-2xl flex-1 flex-col gap-5">
          <WhoseField {...identityForm} />
          <KindFields {...identityForm} />
          <NumberFields {...identityForm} />
          <PictureField {...identityForm} />
          <ConsentField {...identityForm} />
        </div>
      </div>
    </RsvpShell>
  );
}

/** An ID for the hotel, sent once the reply is in and only where the wedding needs one (AC-10.9, D-393, ARsvpId). */
export function RsvpIdentityPage() {
  return <HouseholdGate reply="sent">{(props) => <Identity {...props} />}</HouseholdGate>;
}
