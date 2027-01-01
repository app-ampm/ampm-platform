import type { FormEventHandler, ReactNode, RefObject } from "react";
import { cn, textStyles } from "@ampm/ui/styles";
import type { RsvpWedding } from "@ampm/core";

import { StepHeading } from "@/components/form/step-heading";
import { ProgressSteps } from "@/components/site/progress-steps";

import { CoupleName } from "./couple-name";
import { useRsvpCopy } from "./rsvp-copy";
import { stepPlace, type RsvpStep } from "./rsvp-routes";
import { WeddingPanel } from "./wedding-panel";

interface TopProps {
  /** Its place among the steps; a page beside them has none. */
  readonly step?: RsvpStep | undefined;
  /** Whose reply it is, at a desk. */
  readonly household?: string | undefined;
  readonly wedding: RsvpWedding;
}

/** Whose wedding it is, on a phone, and how far along the reply is: "Step 3 of 7", in words and as a line. */
function StepTop({ step: name, household, wedding }: TopProps) {
  const { steps } = useRsvpCopy();
  const place = name && stepPlace(name, wedding);
  const quiet = textStyles({ variant: "bodySmall", tone: "body" });
  const said = place && steps.spoken(place.step, place.of);
  return (
    <div className="flex min-h-6 flex-wrap items-center gap-x-4 gap-y-3.5">
      <p
        className={cn(
          textStyles({ variant: "heading" }),
          "min-w-0 max-w-full flex-auto break-words text-2xl lg:hidden",
        )}
      >
        <CoupleName name={wedding.name} isOneLine />
      </p>
      {place && said ? (
        <>
          <p aria-hidden className={cn(quiet, "shrink-0 lg:order-2 lg:text-sm")}>
            {said}
          </p>
          <ProgressSteps
            look="line"
            steps={place.of}
            done={place.step}
            label={said}
            className="w-full lg:order-1 lg:w-56"
          />
        </>
      ) : null}
      {household ? (
        <p className={cn(quiet, "order-3 ml-auto hidden lg:block lg:text-sm")}>{household}</p>
      ) : null}
    </div>
  );
}

/** A step that sends something: the whole page is its form, so Enter in a field presses the action at its foot. */
export interface StepForm {
  readonly ref: RefObject<HTMLFormElement | null>;
  readonly onSubmit: FormEventHandler<HTMLFormElement>;
}

export interface RsvpShellProps extends TopProps {
  readonly headingId: string;
  readonly title: string;
  readonly lead?: ReactNode;
  readonly form?: StepForm | undefined;
  readonly children: ReactNode;
  /** The way back and the step's one action; they stay at the foot of a phone. */
  readonly foot: ReactNode;
}

const PAGE = "flex min-w-0 flex-1 flex-col";
const COLUMN = "mx-auto w-full max-w-3xl px-5 md:px-10 lg:mx-0 lg:max-w-none xl:px-18";

/**
 * One step of a guest's reply (ARsvp2, AmRsvp2): how far along it is, the heading, what is asked, the way back and one
 * action, beside the place and the couple's names at a desk.
 *
 *   <RsvpShell step="coming" title="Who’s coming to what?" foot={<StepButtons …>} …>
 */
export function RsvpShell(props: RsvpShellProps) {
  const { headingId, title, lead, form, children, foot, ...top } = props;
  const page = (
    <section aria-labelledby={headingId} className={PAGE}>
      <div className={cn(COLUMN, "flex flex-1 flex-col pb-6 pt-5 md:pt-10 lg:flex-none lg:pt-12")}>
        <StepTop {...top} />
        <div className="flex min-w-0 flex-col gap-2.5 pt-6 lg:gap-3 lg:pt-10">
          <StepHeading id={headingId} title={title} className="lg:text-6xl" />
          {lead ? (
            <p className={cn(textStyles({ tone: "body" }), "max-w-xl text-md lg:text-lg")}>
              {lead}
            </p>
          ) : null}
        </div>
        <div className="flex min-w-0 max-w-4xl flex-col gap-5 pt-5.5 lg:gap-6 lg:pt-8">
          {children}
        </div>
      </div>
      <div className="sticky bottom-0 border-t border-subtle bg-surface lg:static lg:border-t-0">
        <div className={cn(COLUMN, "flex flex-col pb-6 pt-3.5 lg:pb-14 lg:pt-2")}>{foot}</div>
      </div>
    </section>
  );
  return (
    <div className="flex flex-1">
      <WeddingPanel wedding={top.wedding} />
      {form ? (
        <form ref={form.ref} onSubmit={form.onSubmit} noValidate className={PAGE}>
          {page}
        </form>
      ) : (
        page
      )}
    </div>
  );
}
