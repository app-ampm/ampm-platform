import { cn, textStyles } from "@ampm/ui/styles";

import { Band, CLIENT_SIGN_IN_URL, ClosingBand, SectionHeading } from "@/components/site";
import { SampleCues } from "@/features/expertise/sample-cues";

import { INVITATION_STEPS, VERSE_COPY as COPY, VERSE_PARTS } from "./ampmverse-content";
import { AppPicture } from "./app-picture";
import { Phone } from "./devices";
import { VerseOpening } from "./verse-opening";
import { VersePartBand } from "./verse-part";

const HALF = "(min-width: 1024px) 55vw, 100vw";
const PICTURE = "rounded border border-subtle";

/** Plan, compare, collaborate, execute: each with the page of the app that does it. */
function Parts() {
  return (
    <>
      <VersePartBand part={VERSE_PARTS.plan} ground="night" pictureSide="right">
        <AppPicture name="functions" shape="tall" sizes={HALF} className={PICTURE} />
      </VersePartBand>
      <VersePartBand part={VERSE_PARTS.compare} ground="ivory" pictureSide="left">
        <AppPicture name="compare" shape="tall" sizes={HALF} className={PICTURE} />
      </VersePartBand>
      <VersePartBand part={VERSE_PARTS.collaborate} ground="night" pictureSide="right">
        <div className="flex items-center justify-center gap-4 md:gap-8">
          <Phone name="design" className="w-5/12 xl:w-1/3" />
          <Phone name="reply" className="w-5/12 xl:w-1/3" />
        </div>
      </VersePartBand>
      <VersePartBand part={VERSE_PARTS.execute} ground="ivory" pictureSide="left">
        <SampleCues className="mx-auto w-full max-w-form" />
      </VersePartBand>
    </>
  );
}

function BudgetSection() {
  return (
    <Band labelledBy="verse-budget" className="gap-8 md:gap-11">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
        <SectionHeading id="verse-budget" className="lg:max-w-2xl">
          {COPY.budgetTitle}
        </SectionHeading>
        <p className={cn(textStyles({ tone: "body" }), "max-w-lg")}>{COPY.budgetText}</p>
      </div>
      <AppPicture name="budget" shape="wide" sizes="100vw" className={PICTURE} />
    </Band>
  );
}

/** How a family gets in: a talk, an invitation, a code. */
function InvitationSection() {
  return (
    <Band ground="gold" labelledBy="verse-invitation" className="gap-8 md:gap-12 xl:py-21">
      <SectionHeading id="verse-invitation">{COPY.invitedTitle}</SectionHeading>
      <ol className="grid gap-6 md:grid-cols-3 md:gap-10">
        {INVITATION_STEPS.map(({ title, text }, index) => (
          <li key={title} className="flex gap-5 border-t-2 border-current pt-4.5">
            <span aria-hidden className={cn(textStyles({ variant: "title" }), "text-6xl")}>
              {index + 1}
            </span>
            <span className="flex flex-col gap-0.5">
              <strong className={cn(textStyles({ weight: "bold" }), "text-lg lg:text-lg")}>
                {title}
              </strong>
              <span className={textStyles()}>{text}</span>
            </span>
          </li>
        ))}
      </ol>
    </Band>
  );
}

/** AMPMverse, the platform clients are invited to (AsVerse): what it does, each with its own page, and the way in. */
export function AmpmversePage() {
  return (
    <>
      <VerseOpening />
      <Parts />
      <BudgetSection />
      <InvitationSection />
      <ClosingBand
        headingId="verse-closing"
        title={COPY.closingTitle}
        body={COPY.closingText}
        action={{ label: COPY.clientLogin, href: CLIENT_SIGN_IN_URL }}
        second={null}
        photo="mandap2"
        frame={{ left: 60, top: 50 }}
      />
    </>
  );
}
