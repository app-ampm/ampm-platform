"use client";

import { useRsvpFile } from "@ampm/api-client";
import { cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon, type SiteIconName } from "@ampm/web-forms";
import type { RsvpFileRequest } from "@ampm/core";

import { FormButton } from "@/components/form/form-button";
import { StepHeading } from "@/components/form/step-heading";
import { ButtonLink } from "@/components/site/button-link";

import { DayArches } from "./day-arches";
import { HouseholdGate, type HouseholdPageProps } from "./household-gate";
import { IdentityPart } from "./identity-part";
import { LineList } from "./line-list";
import { comersOf, peopleOf, type Person, type RsvpFunction } from "./people";
import { PictureSheet } from "./picture-sheet";
import { ReplyCard } from "./reply-card";
import { useRsvpCopy } from "./rsvp-copy";
import { EMPTY_DRAFT, hasAnswers } from "./rsvp-draft";
import { NoticeCard } from "./rsvp-notice";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES } from "./rsvp-routes";
import { TextLink } from "./text-link";
import { askedOf, stillAsked, travels } from "./travel";
import { travelLines } from "./travel-lines";
import { useRefused } from "./use-refused";

type As = RsvpFileRequest["as"];
const FILES = [
  { as: "calendar", icon: "calendar-check" },
  { as: "pdf", icon: "download" },
] as const satisfies readonly { readonly as: As; readonly icon: SiteIconName }[];

/** The days for their calendar, and to print. The address is asked for at the press: it opens for 15 minutes only. */
function DayFiles({ sessionToken }: Pick<HouseholdPageProps, "sessionToken">) {
  const { done } = useRsvpCopy();
  const { mutate, isPending, variables } = useRsvpFile();
  const { refused, onError } = useRefused();
  const opening = isPending ? variables.body.as : null;
  const open = (as: As) =>
    mutate(
      { sessionToken, body: { as } },
      { onSuccess: (url) => window.location.assign(url), onError },
    );
  return (
    <div className="flex w-full flex-col gap-3">
      {refused.notice ? <NoticeCard notice={refused.notice} /> : null}
      {FILES.map(({ as, icon }, index) => (
        <FormButton
          key={as}
          variant={index === 0 ? "primary" : "secondary"}
          size="lg"
          isWide
          isBusy={opening === as}
          onClick={() => open(as)}
        >
          <span className="flex items-center justify-center gap-2.5">
            <SiteIcon name={icon} />
            {opening === as ? done.opening : done[as]}
          </span>
        </FormButton>
      ))}
    </div>
  );
}

const functionsOf = (people: readonly Person[]): readonly RsvpFunction[] => {
  const coming = people.flatMap(({ places }) => places.filter(({ isComing }) => isComing));
  return [...new Map(coming.map(({ fn }) => [fn.id, fn])).values()];
};

/** The journey and the room as AMPM has them, and the way to tell what is still asked (GR-05). */
function JourneyPart({ household }: Pick<HouseholdPageProps, "household">) {
  const copy = useRsvpCopy();
  const { done } = copy;
  if (!travels(household, EMPTY_DRAFT)) return null;
  const lines = travelLines(household, EMPTY_DRAFT, copy);
  const { ways, room } = stillAsked(household);
  return (
    <section aria-labelledby="rsvp-journey" className="flex w-full flex-col gap-3 text-left">
      <h2 id="rsvp-journey" className={textStyles({ variant: "subheading" })}>
        {done.travel[askedOf(household)]}
      </h2>
      {lines.length > 0 ? <LineList lines={lines} /> : null}
      {ways.length > 0 || room ? (
        <ButtonLink href={RSVP_ROUTES.travel} variant="secondary" className="w-full">
          {ways.length > 0 ? done.tellTravel : done.tellRoom}
        </ButtonLink>
      ) : null}
    </section>
  );
}

/** What was sent, once: from here on only the RSVP team changes it (AC-10.13). */
function Sent({ household, sessionToken }: HouseholdPageProps) {
  const { done } = useRsvpCopy();
  const { draft } = useRsvpSite();
  const people = peopleOf(household, EMPTY_DRAFT);
  const comers = comersOf(people);
  const isComing = comers.length > 0;
  const going = new Set(functionsOf(comers).map(({ id }) => id));
  const { city } = household.wedding;
  return (
    <PictureSheet city={city} picture={isComing ? "peacock" : undefined} headingId="rsvp-done">
      <StepHeading id="rsvp-done" title={isComing ? done.title(city) : done.nobodyTitle} />
      <p className={cn(textStyles({ tone: "body", align: "center" }))}>
        {isComing ? done.onTheList(comers.length, people.length) : done.nobody}
      </p>
      {hasAnswers(draft) ? <NoticeCard notice={{ message: done.notSent }} /> : null}
      {isComing ? (
        <>
          <DayArches functions={household.functions.filter(({ id }) => going.has(id))} />
          <DayFiles sessionToken={sessionToken} />
        </>
      ) : null}
      <JourneyPart household={household} />
      <IdentityPart household={household} />
      <TextLink before={done.changed} words={done.correct} href={RSVP_ROUTES.ask} />
      <section aria-labelledby="rsvp-sent-reply" className="flex w-full flex-col gap-2 text-left">
        <h2 id="rsvp-sent-reply" className={textStyles({ variant: "subheading" })}>
          {done.reply}
        </h2>
        <ReplyCard people={people} functions={household.functions} />
      </section>
    </PictureSheet>
  );
}

/** GR-07, the thank you with the days and what was sent (Rsvp-7-Done). */
export function RsvpDonePage() {
  return <HouseholdGate reply="sent">{(props) => <Sent {...props} />}</HouseholdGate>;
}
