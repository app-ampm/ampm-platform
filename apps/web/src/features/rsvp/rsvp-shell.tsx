import type { FormEventHandler, ReactNode, RefObject } from "react";
import Link from "next/link";
import { cn, focusRingStyles, sceneFor, textStyles, type ArtName } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";
import type { RsvpWedding } from "@ampm/core";

import { StepHeading } from "@/components/form/step-heading";
import { Artwork } from "@/components/site/artwork";
import { Garland } from "@/components/site/garland";

import { useRsvpCopy } from "./rsvp-copy";
import { placeOf, weddingDays } from "./rsvp-format";
import { stepPlace, type RsvpStep } from "./rsvp-routes";

/** Beside the page at a desk (Rsvp-Laptop): whose wedding, where and when, over the place at night. */
export function WeddingPanel({ wedding }: { readonly wedding: RsvpWedding }) {
  const copy = useRsvpCopy();
  const place = [placeOf(wedding), weddingDays(wedding, copy.locale)].filter(Boolean).join(", ");
  return (
    <aside className="on-night sticky top-0 hidden h-screen w-112 shrink-0 flex-col justify-between overflow-hidden bg-surface text-primary lg:flex">
      <div className="flex flex-col gap-3 px-11 pt-13">
        <p lang="hi" className={textStyles({ variant: "greeting", tone: "accent" })}>
          {copy.greeting}
        </p>
        <p className={cn(textStyles({ variant: "display" }), "text-balance lg:text-6xl")}>
          {wedding.name}
        </p>
        <p className={cn(textStyles({ weight: "semibold" }), "text-pretty")}>{place}</p>
      </div>
      <Artwork name={sceneFor(wedding.city)} lazy={false} className="min-h-0 w-full" />
    </aside>
  );
}

interface TopProps {
  /** Its place among the steps; a page beside them has none. */
  readonly step?: RsvpStep | undefined;
  readonly backTo: string;
  /** Whose reply it is, at a desk. */
  readonly household?: string | undefined;
  readonly wedding: RsvpWedding;
}

/** The way back, and how far along the reply is. */
function StepTop({ step: name, backTo, household, wedding }: TopProps) {
  const { steps } = useRsvpCopy();
  const place = name && stepPlace(name, wedding);
  const quiet = cn(textStyles({ variant: "label", tone: "muted" }), "shrink-0");
  return (
    <div className="flex min-h-touch items-center gap-2 lg:gap-4">
      <Link
        href={backTo}
        aria-label={steps.back}
        className={cn(
          "-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full lg:hidden",
          focusRingStyles,
        )}
      >
        <SiteIcon name="arrow-right" className="size-6 rotate-180" />
      </Link>
      {place ? (
        <>
          <Garland
            steps={place.of}
            done={place.step}
            label={steps.spoken(place.step, place.of)}
            className="h-auto min-w-0 max-w-64 flex-1"
          />
          <p aria-hidden className={cn(quiet, "ml-auto lg:ml-0")}>
            {steps.count(place.step, place.of)}
          </p>
        </>
      ) : null}
      {household ? <p className={cn(quiet, "ml-auto hidden lg:block")}>{household}</p> : null}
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
  readonly lead?: string | undefined;
  /** A drawing beside the heading (Rsvp-4-Meals). */
  readonly picture?: ArtName | undefined;
  readonly form?: StepForm | undefined;
  readonly children: ReactNode;
  /** The step's one action; it stays at the foot of a phone. */
  readonly foot: ReactNode;
}

const PAGE = "flex min-w-0 flex-1 flex-col";

/**
 * One step of a guest's reply (Rsvp-2-Household, Rsvp-3-Coming, Rsvp-Laptop): how far along it is, the heading, what
 * is asked, and one action.
 *
 *   <RsvpShell step="coming" backTo={RSVP_ROUTES.household} title="Who’s coming to what?" …>
 */
export function RsvpShell(props: RsvpShellProps) {
  const { headingId, title, lead, picture, form, children, foot, ...top } = props;
  const page = (
    <section aria-labelledby={headingId} className={PAGE}>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-5 pb-6 pt-5 lg:max-w-none lg:flex-none lg:gap-5.5 lg:px-14 lg:pt-12">
        <StepTop {...top} />
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <StepHeading id={headingId} title={title} />
            {lead ? <p className={textStyles({ tone: "muted" })}>{lead}</p> : null}
          </div>
          {picture ? (
            <Artwork name={picture} lazy={false} className="size-24 shrink-0 rounded-full" />
          ) : null}
        </div>
        {children}
      </div>
      <div className="sticky bottom-0 border-t-1.5 border-subtle bg-surface lg:static lg:border-t-0">
        <div className="mx-auto flex w-full max-w-xl flex-col px-5 pb-6 pt-3.5 lg:max-w-none lg:px-14 lg:pb-12 lg:pt-0">
          {foot}
        </div>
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
