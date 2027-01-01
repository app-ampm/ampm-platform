"use client";

import { travelDirection } from "@ampm/core";

import { FormButton } from "@/components/form/form-button";
import { WaitButton } from "@/components/form/wait-button";

import { HouseholdGate, type HouseholdPageProps } from "./household-gate";
import { RoomPart } from "./room-part";
import { useRsvpCopy } from "./rsvp-copy";
import { NoticeCard } from "./rsvp-notice";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES } from "./rsvp-routes";
import { RsvpShell } from "./rsvp-shell";
import { StepButtons } from "./step-buttons";
import { TextLink } from "./text-link";
import { isAsked, stillAsked, travels } from "./travel";
import { useSendTo } from "./use-send-to";
import { useTravelForm, type TravelForm } from "./use-travel-form";
import { WayPart } from "./way-part";

type Household = Pick<HouseholdPageProps, "household">;

/** On to the check, or to the RSVP team once the reply is sent: then only while something is still asked. */
function TravelFoot({
  household,
  notice,
  isSending,
}: Household & Pick<TravelForm, "notice" | "isSending">) {
  const { travel, errors } = useRsvpCopy();
  const isSent = household.sentAt !== null;
  return (
    <StepButtons backTo={isSent ? RSVP_ROUTES.done : RSVP_ROUTES.meals}>
      {isSent ? (
        <WaitButton
          type="submit"
          isBusy={isSending}
          retryAt={notice?.retryAt ?? null}
          words={travel.send}
          busyWords={travel.sending}
          waitWords={errors.retryIn}
        />
      ) : (
        <FormButton type="submit">{travel.next}</FormButton>
      )}
    </StepButtons>
  );
}

/** The way there and the way home, where the wedding asks for them. */
function WayParts({ household, form }: Household & { readonly form: TravelForm }) {
  const { travel, errors, setWay } = form;
  const { travel: known, wedding } = household;
  if (known === null) return null;
  return travelDirection.options.map((way) => (
    <WayPart
      key={way}
      direction={way}
      known={known[way]}
      way={travel[way]}
      error={errors[way]}
      wedding={wedding}
      onChange={(change) => setWay(way, change)}
    />
  ));
}

function Travel(props: HouseholdPageProps) {
  const { household } = props;
  const { travel: copy } = useRsvpCopy();
  const { draft } = useRsvpSite();
  const travelForm = useTravelForm(props);
  const { form, travel, setRoom, notice, isSending } = travelForm;
  const isSent = household.sentAt !== null;
  const isOpen = isAsked(stillAsked(household));
  const isHere = travels(household, draft) && (isOpen || !isSent);
  const elsewhere = isSent ? RSVP_ROUTES.done : RSVP_ROUTES.check;
  useSendTo(isHere ? null : elsewhere);
  return (
    <RsvpShell
      step={isSent ? undefined : "travel"}
      headingId="rsvp-travel"
      title={household.travel ? copy.title : copy.titleRoom}
      lead={isOpen && !isSent ? copy.later : undefined}
      household={household.name}
      wedding={household.wedding}
      form={form}
      foot={<TravelFoot {...{ household, notice, isSending }} />}
    >
      {notice ? <NoticeCard notice={notice} /> : null}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-2 lg:gap-x-12 lg:gap-y-9">
        <WayParts household={household} form={travelForm} />
        {household.rooms ? (
          <div className="lg:col-span-2">
            <RoomPart rooms={household.rooms} said={travel} onChange={setRoom} />
          </div>
        ) : null}
      </div>
      {household.travel ? (
        <TextLink before={copy.apart} words={copy.tellTeam} href={RSVP_ROUTES.ask} />
      ) : null}
    </RsvpShell>
  );
}

/** GR-05, how they travel and whether they need a room, with the reply or after it (ARsvpTravel). */
export function RsvpTravelPage() {
  return <HouseholdGate reply="either">{(props) => <Travel {...props} />}</HouseholdGate>;
}
