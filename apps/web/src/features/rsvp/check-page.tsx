"use client";

import { CheckboxField, type SiteIconName } from "@ampm/web-forms";

import { FormButton } from "@/components/form/form-button";
import { WaitButton } from "@/components/form/wait-button";

import { EditRow } from "./edit-row";
import { HouseholdGate, type HouseholdPageProps } from "./household-gate";
import { LineWords } from "./line-list";
import { comersOf, peopleOf, unfedOf } from "./people";
import { whatsappOf } from "./reply";
import { ReplyCard } from "./reply-card";
import { useRsvpCopy } from "./rsvp-copy";
import { withWhatsapp } from "./rsvp-draft";
import { NoticeCard } from "./rsvp-notice";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES } from "./rsvp-routes";
import { RsvpShell } from "./rsvp-shell";
import { FootNote, StepButtons } from "./step-buttons";
import { TextLink } from "./text-link";
import { askedOf, travelErrors, travels } from "./travel";
import { travelLines, type TravelLine } from "./travel-lines";
import { useSendReply, type SendingReply } from "./use-send-reply";
import { useSendTo } from "./use-send-to";

const line = (icon: SiteIconName, words: string): TravelLine => ({
  key: words,
  icon,
  words,
  people: [],
});

/** Every part of the reply, each with the way back to it. */
function Parts({ household }: Pick<HouseholdPageProps, "household">) {
  const copy = useRsvpCopy();
  const { check } = copy;
  const { draft } = useRsvpSite();
  const isSomebodyComing = comersOf(peopleOf(household, draft)).length > 0;
  const isTravelling = travels(household, draft);
  const said = travelLines(household, draft, copy);
  const isLater = isTravelling && said.length === 0;
  const parts = [
    { href: RSVP_ROUTES.coming, lines: [line("list-checks", check.coming)] },
    { href: RSVP_ROUTES.meals, lines: isSomebodyComing ? [line("utensils", check.meals)] : [] },
    {
      href: RSVP_ROUTES.travel,
      lines: isLater ? [line("plane", check.travelLater[askedOf(household)])] : said,
    },
  ];
  return (
    <ul className="rounded-xl bg-surface-elevated px-4">
      {parts.flatMap(({ href, lines }) =>
        lines.map((one) => (
          <EditRow key={one.key} href={href}>
            <LineWords line={one} />
          </EditRow>
        )),
      )}
    </ul>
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
  const isMissingDay = Object.keys(travelErrors(household, draft)).length > 0;
  useSendTo(
    unfedOf(people).length > 0 ? RSVP_ROUTES.meals : isMissingDay ? RSVP_ROUTES.travel : null,
  );
  const backTo = travels(household, draft)
    ? RSVP_ROUTES.travel
    : isSomebodyComing
      ? RSVP_ROUTES.meals
      : RSVP_ROUTES.coming;
  return (
    <RsvpShell
      step="check"
      backTo={backTo}
      headingId="rsvp-check"
      title={check.title}
      household={household.name}
      wedding={household.wedding}
      foot={<SendFoot {...sending} backTo={backTo} />}
    >
      {sending.notice ? <NoticeCard notice={sending.notice} /> : null}
      <ReplyCard people={people} functions={household.functions} />
      <Parts household={household} />
      <WhatsappTick household={household} />
      <TextLink before={check.question} words={check.ask} href={RSVP_ROUTES.ask} />
    </RsvpShell>
  );
}

/** GR-06, the whole reply before it is sent (Rsvp-6-Review). */
export function RsvpCheckPage() {
  return <HouseholdGate>{(props) => <Check {...props} />}</HouseholdGate>;
}
