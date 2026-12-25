"use client";

import Link from "next/link";
import { cn, focusRingStyles, linkLabelStyles, textStyles } from "@ampm/ui/styles";
import { CheckboxField, SiteIcon, type SiteIconName } from "@ampm/web-forms";

import { FormButton } from "@/components/form/form-button";
import { WaitButton } from "@/components/form/wait-button";

import { HouseholdGate, type HouseholdPageProps } from "./household-gate";
import { comersOf, peopleOf, unfedOf } from "./people";
import { whatsappOf } from "./reply";
import { ReplyCard } from "./reply-card";
import { useRsvpCopy } from "./rsvp-copy";
import { withWhatsapp } from "./rsvp-draft";
import { NoticeCard } from "./rsvp-notice";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES, RSVP_STEPS } from "./rsvp-routes";
import { RsvpShell } from "./rsvp-shell";
import { FootNote, StepButtons } from "./step-buttons";
import { TextLink } from "./text-link";
import { useSendReply, type SendingReply } from "./use-send-reply";
import { useSendTo } from "./use-send-to";

interface EditRowProps {
  readonly icon: SiteIconName;
  readonly words: string;
  readonly href: string;
}

/** A step of the reply, and the way back to it. */
function EditRow({ icon, words, href }: EditRowProps) {
  const { check } = useRsvpCopy();
  return (
    <li className="border-b border-subtle last:border-b-0">
      <Link
        href={href}
        className={cn("flex min-h-14 items-center gap-3.5 rounded-sm", focusRingStyles)}
      >
        <SiteIcon name={icon} className="text-accent" />
        <span className={cn(textStyles({ tone: "primary" }), "min-w-0")}>{words}</span>
        <span
          className={cn(
            linkLabelStyles({ variant: "standalone", textVariant: "bodySmall" }),
            "ml-auto shrink-0",
          )}
        >
          {check.edit}
        </span>
      </Link>
    </li>
  );
}

interface FootProps extends SendingReply {
  readonly backTo: string;
}

/** The one press that sends it, and what it means. */
function SendFoot({ send, isSending, notice, isOutdated, backTo }: FootProps) {
  const { check, errors } = useRsvpCopy();
  return (
    <FootNote words={check.once}>
      <StepButtons backTo={backTo}>
        {isOutdated ? (
          <FormButton onClick={() => window.location.reload()}>{check.openAgain}</FormButton>
        ) : (
          <WaitButton
            onClick={send}
            isBusy={isSending}
            retryAt={notice?.retryAt ?? null}
            words={check.send}
            busyWords={check.sending}
            waitWords={errors.retryIn}
          />
        )}
      </StepButtons>
    </FootNote>
  );
}

/** Whether AMPM may write to them on WhatsApp: never ticked for them (U-10). */
function WhatsappTick({ household }: Pick<HouseholdPageProps, "household">) {
  const { check } = useRsvpCopy();
  const { draft, edit } = useRsvpSite();
  const takesIt = whatsappOf(household, draft);
  if (takesIt === null) return null;
  return (
    <CheckboxField
      id="rsvp-whatsapp"
      label={check.whatsapp}
      checked={takesIt}
      onChange={({ target }) => edit((from) => withWhatsapp(from, target.checked))}
    />
  );
}

function Check(props: HouseholdPageProps) {
  const { household } = props;
  const { check } = useRsvpCopy();
  const { draft } = useRsvpSite();
  const sending = useSendReply(props);
  const people = peopleOf(household, draft);
  const isSomebodyComing = comersOf(people).length > 0;
  useSendTo(unfedOf(people).length > 0 ? RSVP_ROUTES.meals : null);
  const backTo = isSomebodyComing ? RSVP_ROUTES.meals : RSVP_ROUTES.coming;
  return (
    <RsvpShell
      step={RSVP_STEPS.check}
      backTo={backTo}
      headingId="rsvp-check"
      title={check.title}
      household={household.name}
      wedding={household.wedding}
      foot={<SendFoot {...sending} backTo={backTo} />}
    >
      {sending.notice ? <NoticeCard notice={sending.notice} /> : null}
      <ReplyCard people={people} functions={household.functions} />
      <ul className="rounded-xl bg-surface-elevated px-4">
        <EditRow icon="list-checks" words={check.coming} href={RSVP_ROUTES.coming} />
        {isSomebodyComing ? (
          <EditRow icon="utensils" words={check.meals} href={RSVP_ROUTES.meals} />
        ) : null}
      </ul>
      <WhatsappTick household={household} />
      <TextLink before={check.question} words={check.ask} href={RSVP_ROUTES.ask} />
    </RsvpShell>
  );
}

/** GR-06, the whole reply before it is sent (Rsvp-6-Review). */
export function RsvpCheckPage() {
  return <HouseholdGate>{(props) => <Check {...props} />}</HouseholdGate>;
}
