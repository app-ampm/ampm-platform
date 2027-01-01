"use client";

import { useRsvpFile } from "@ampm/api-client";
import { cn, textStyles } from "@ampm/ui/styles";
import type { RsvpFileRequest } from "@ampm/core";

import { FormButton } from "@/components/form/form-button";
import { ButtonLink } from "@/components/site/button-link";
import { placePhoto } from "@/components/site/photo-files";
import { leaveTo } from "@/lib/leave-to";

import { HouseholdGate, type HouseholdPageProps } from "./household-gate";
import { IdentityPart } from "./identity-part";
import { LineList, RowWords, ruledRowStyles } from "./line-list";
import { comersOf, peopleOf, type Person, type RsvpFunction } from "./people";
import { ReplyCard } from "./reply-card";
import { useRsvpCopy } from "./rsvp-copy";
import { EMPTY_DRAFT, hasAnswers } from "./rsvp-draft";
import { NoticeCard } from "./rsvp-notice";
import { useRsvpSite } from "./rsvp-provider";
import { dayAndTime } from "./rsvp-format";
import { RSVP_ROUTES } from "./rsvp-routes";
import { TextLink } from "./text-link";
import { ThanksFrame } from "./thanks-frame";
import { askedOf, stillAsked, travels } from "./travel";
import { travelLines } from "./travel-lines";
import { useRefused } from "./use-refused";

type As = RsvpFileRequest["as"];
const FILES = ["calendar", "pdf"] as const satisfies readonly As[];

/** The days for their calendar, and to print. The address is asked for at the press: it opens for 15 minutes only. */
function DayFiles({ sessionToken }: Pick<HouseholdPageProps, "sessionToken">) {
  const { done } = useRsvpCopy();
  const { mutate, isPending, variables } = useRsvpFile();
  const { refused, onError } = useRefused();
  const opening = isPending ? variables.body.as : null;
  const open = (as: As) => mutate({ sessionToken, body: { as } }, { onSuccess: leaveTo, onError });
  return (
    <div className="flex flex-col gap-3">
      {refused.notice ? <NoticeCard notice={refused.notice} /> : null}
      <div className="flex flex-col gap-2.5 md:flex-row">
        {FILES.map((as, index) => (
          <span key={as} className="flex flex-col md:flex-1">
            <FormButton
              variant={index === 0 ? "primary" : "secondary"}
              size="lg"
              isWide
              isBusy={opening === as}
              onClick={() => open(as)}
            >
              {opening === as ? done.opening : done[as]}
            </FormButton>
          </span>
        ))}
      </div>
    </div>
  );
}

/** The functions the household comes to, each with its day and time. */
function Days({ functions }: { readonly functions: readonly RsvpFunction[] }) {
  const copy = useRsvpCopy();
  return (
    <ul>
      {functions.map((fn) => (
        <li key={fn.id} className={cn(ruledRowStyles, "min-h-12")}>
          <RowWords title={fn.name} />
          <span className={cn(textStyles({ variant: "bodySmall", tone: "body" }), "shrink-0")}>
            {dayAndTime(fn, copy)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A part of the page under its own heading. */
const headingStyles = cn(textStyles({ variant: "heading" }), "text-3xl");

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
    <section aria-labelledby="rsvp-journey" className="flex flex-col gap-3">
      <h2 id="rsvp-journey" className={headingStyles}>
        {done.travel[askedOf(household)]}
      </h2>
      {lines.length > 0 ? <LineList lines={lines} /> : null}
      {ways.length > 0 || room ? (
        <ButtonLink href={RSVP_ROUTES.travel} variant="secondary" size="lg" fullWidth>
          {ways.length > 0 ? done.tellTravel : done.tellRoom}
        </ButtonLink>
      ) : null}
    </section>
  );
}

/** What was sent, once: from here on only the RSVP team changes it (AC-10.13). */
function Reply({ people }: { readonly people: readonly Person[] }) {
  const { done } = useRsvpCopy();
  return (
    <section aria-labelledby="rsvp-sent-reply" className="flex flex-col gap-3">
      <h2 id="rsvp-sent-reply" className={headingStyles}>
        {done.reply}
      </h2>
      <ReplyCard people={people} />
      <div className="pt-2">
        <TextLink before={done.changed} words={done.correct} href={RSVP_ROUTES.ask} />
      </div>
    </section>
  );
}

function Sent({ household, sessionToken }: HouseholdPageProps) {
  const { done } = useRsvpCopy();
  const { draft } = useRsvpSite();
  const people = peopleOf(household, EMPTY_DRAFT);
  const comers = comersOf(people);
  const isComing = comers.length > 0;
  const going = new Set(functionsOf(comers).map(({ id }) => id));
  const { city } = household.wedding;
  return (
    <ThanksFrame
      picture={isComing ? "pavilion2" : placePhoto(city)}
      headingId="rsvp-done"
      title={isComing ? done.title(city) : done.nobodyTitle}
      lead={isComing ? done.onTheList(comers.length, people.length) : done.nobody}
    >
      {hasAnswers(draft) ? <NoticeCard notice={{ message: done.notSent }} /> : null}
      <div className="grid grid-cols-1 gap-9 lg:grid-cols-2 lg:gap-14 xl:gap-18">
        <div className="flex min-w-0 flex-col gap-9 empty:hidden">
          {isComing ? (
            <div className="flex flex-col gap-4.5">
              <Days functions={household.functions.filter(({ id }) => going.has(id))} />
              <DayFiles sessionToken={sessionToken} />
            </div>
          ) : null}
          <IdentityPart household={household} at="phone" />
          <JourneyPart household={household} />
        </div>
        <div className="flex min-w-0 flex-col gap-9">
          <IdentityPart household={household} at="desk" />
          <Reply people={people} />
        </div>
      </div>
    </ThanksFrame>
  );
}

/** GR-07, the thank you with the days and what was sent (ARsvp3). */
export function RsvpDonePage() {
  return <HouseholdGate reply="sent">{(props) => <Sent {...props} />}</HouseholdGate>;
}
