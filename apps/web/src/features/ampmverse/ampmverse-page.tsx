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

interface DeskOrPhoneProps {
  /** The picture a tablet and a desk show; a phone shows the same page as a phone has it. */
  readonly name: "functions" | "compare" | "budget";
  readonly shape: "tall" | "wide";
  readonly sizes: string;
}

/** One page of the app, as the window it is seen in has it: a desk's page shrunk to a phone could not be read. */
function DeskOrPhone({ name, shape, sizes }: DeskOrPhoneProps) {
  return (
    <>
      <AppPicture
        name={name}
        shape={shape}
        sizes={sizes}
        className={cn(PICTURE, "hidden md:block")}
      />
      <Phone name={`${name}-phone`} className="mx-auto w-8/12 md:hidden" />
    </>
  );
}

/** Plan, compare, collaborate, execute: each with the page of the app that does it. */
function Parts() {
  return (
    <>
      <VersePartBand part={VERSE_PARTS.plan} ground="night" pictureSide="right">
        <DeskOrPhone name="functions" shape="tall" sizes={HALF} />
      </VersePartBand>
      <VersePartBand part={VERSE_PARTS.compare} ground="ivory" pictureSide="left">
        <DeskOrPhone name="compare" shape="tall" sizes={HALF} />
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
      <DeskOrPhone name="budget" shape="wide" sizes="100vw" />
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
