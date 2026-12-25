"use client";

import { useState } from "react";
import { textStyles } from "@ampm/ui/styles";
import { ChoiceSegments, TextAreaField, type ChoiceOption } from "@ampm/web-forms";
import { guestAnswerBy, type GuestAnswerBy } from "@ampm/core";

import { WaitButton } from "@/components/form/wait-button";
import { StepHeading } from "@/components/form/step-heading";
import { ButtonLink } from "@/components/site/button-link";

import { ContactCard } from "./contact-card";
import { HouseholdGate, type HouseholdPageProps } from "./household-gate";
import { PictureSheet } from "./picture-sheet";
import { useRsvpCopy } from "./rsvp-copy";
import { NoticeCard } from "./rsvp-notice";
import { RSVP_ROUTES } from "./rsvp-routes";
import { RsvpShell } from "./rsvp-shell";
import { StepButtons } from "./step-buttons";
import { useAskForm, type AskForm } from "./use-ask-form";

const ICONS = {
  whatsapp: "message-circle",
  call: "phone",
  email: "mail",
} as const satisfies Record<GuestAnswerBy, ChoiceOption["icon"]>;

/** Where the page came from: what was sent, or the check before it. */
const cameFrom = ({ sentAt }: HouseholdPageProps["household"]): string =>
  sentAt === null ? RSVP_ROUTES.check : RSVP_ROUTES.done;

/** The message is with the team, and how they will answer it. */
function Asked({ household, by }: Pick<HouseholdPageProps, "household"> & { by: GuestAnswerBy }) {
  const { ask } = useRsvpCopy();
  return (
    <PictureSheet city={household.wedding.city} headingId="rsvp-asked" align="start">
      <StepHeading id="rsvp-asked" title={ask.sentTitle} />
      <p className={textStyles({ tone: "body" })}>{ask.sent[by]}</p>
      <ButtonLink href={cameFrom(household)} variant="secondary">
        {ask.back}
      </ButtonLink>
    </PictureSheet>
  );
}

type FieldsProps = Pick<HouseholdPageProps, "household"> &
  Pick<AskForm, "asking" | "set" | "refused">;

/** The message, how to hear back, and the number to ring instead. */
function AskFields({ household, asking, set, refused }: FieldsProps) {
  const { ask } = useRsvpCopy();
  const ways = guestAnswerBy.options.filter((way) => way !== "email" || household.canEmail);
  return (
    <div className="flex flex-col gap-4 lg:max-w-lg">
      <TextAreaField
        id="rsvp-message"
        label={ask.message}
        rows={5}
        value={asking.message}
        onChange={({ target }) => set({ message: target.value })}
        error={refused.errors["message"]}
      />
      <ChoiceSegments
        name="rsvp-answer-by"
        legend={ask.answerBy}
        look="outline"
        options={ways.map((value) => ({ value, label: ask.ways[value], icon: ICONS[value] }))}
        value={asking.answerBy}
        onChange={({ target }) => set({ answerBy: target.value as GuestAnswerBy })}
      />
      <ContactCard contact={household.contact} isSecondWay />
    </div>
  );
}

interface AskProps extends HouseholdPageProps {
  readonly onSent: (by: GuestAnswerBy) => void;
}

function Ask({ household, sessionToken, onSent }: AskProps) {
  const { ask, errors } = useRsvpCopy();
  const { form, asking, set, refused, isSending } = useAskForm(sessionToken, onSent);
  const isSent = household.sentAt !== null;
  return (
    <RsvpShell
      backTo={cameFrom(household)}
      headingId="rsvp-ask"
      title={isSent ? ask.changedTitle : ask.title}
      lead={isSent ? ask.changedLead : ask.lead}
      household={household.name}
      wedding={household.wedding}
      form={form}
      foot={
        <StepButtons backTo={cameFrom(household)}>
          <WaitButton
            type="submit"
            isBusy={isSending}
            retryAt={refused.notice?.retryAt ?? null}
            words={ask.send}
            busyWords={ask.sending}
            waitWords={errors.retryIn}
          />
        </StepButtons>
      }
    >
      {refused.notice ? <NoticeCard notice={refused.notice} /> : null}
      <AskFields {...{ household, asking, set, refused }} />
    </RsvpShell>
  );
}

function Asking(props: HouseholdPageProps) {
  const [by, setBy] = useState<GuestAnswerBy | null>(null);
  if (by !== null) return <Asked household={props.household} by={by} />;
  return <Ask {...props} onSent={setBy} />;
}

/** GR-09, a message to the RSVP team (Rsvp-Correction): what has changed, or a question before the reply. */
export function RsvpAskPage() {
  return <HouseholdGate reply="either">{(props) => <Asking {...props} />}</HouseholdGate>;
}
