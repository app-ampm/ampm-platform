import Link from "next/link";
import type { ReactNode } from "react";

import { cn, linkLabelStyles, linkStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { StepHeading } from "@/components/form/step-heading";

import { HOTEL_FORM_COPY as COPY } from "./hotel-form-copy";

/** The identity step's three steps: welcome, your details, your code. */
export const IDENTITY_STEP_COUNT = 3;

export interface StepShellProps {
  /** The heading's id; the page's section is the region it names. */
  readonly headingId: string;
  readonly title: string;
  /** Over the heading: the way back to the page this one belongs to ("All sections"). */
  readonly back?: { readonly href: string; readonly words: string } | undefined;
  /** 1 to 3: the sign-in step on screen, said over the heading ("Step 2 of 3"). */
  readonly step?: number | undefined;
  readonly lead?: ReactNode;
  /**
   * Moves focus to the heading when the step appears, so a screen reader starts at the new step; false
   * where a field takes focus instead (the code field, for the phone's SMS code autofill).
   */
  readonly isFocusedOnShow?: boolean | undefined;
  /**
   * step (default): one column under the heading, as wide as a form reads well. page: the heading, then the
   * page's own columns.
   */
  readonly layout?: "step" | "page" | undefined;
  /** Under the heading's line: a status in words, or the page's one gold action. */
  readonly under?: ReactNode;
  readonly children: ReactNode;
}

/** The way back over the heading, behind a gold arrow. */
function BackLink({ href, words }: { readonly href: string; readonly words: string }) {
  return (
    <Link
      href={href}
      className={cn(
        linkStyles({ variant: "standalone" }),
        "-mb-1.5 gap-2.5 self-start no-underline",
      )}
    >
      <SiteIcon name="arrow-left" className="size-4.5 text-accent" />
      <span
        className={cn(
          linkLabelStyles({ variant: "standalone", tone: "primary" }),
          "text-sm no-underline",
        )}
      >
        {words}
      </span>
    </Link>
  );
}

/** Where the person is, the heading and its line, and the action under them. */
function StepIntro(props: Omit<StepShellProps, "layout" | "children">) {
  const { headingId, title, back, step, lead, isFocusedOnShow = true, under } = props;
  return (
    <header className="flex min-w-0 flex-col items-start gap-2.5">
      {back ? <BackLink {...back} /> : null}
      {step === undefined ? null : (
        <p className={textStyles({ variant: "label", tone: "body" })}>
          {COPY.step(step, IDENTITY_STEP_COUNT)}
        </p>
      )}
      <StepHeading
        id={headingId}
        title={title}
        isFocusedOnShow={isFocusedOnShow}
        className="max-w-full text-5.5xl lg:text-6.5xl"
      />
      {lead ? (
        <p className={cn(textStyles({ tone: "body" }), "max-w-160 text-pretty md:text-lg")}>
          {lead}
        </p>
      ) : null}
      {under}
    </header>
  );
}

/**
 * A page of the hotel form (AHotelForm, AHotelVenue): the page's one h1, large, and its line, then what is
 * filled in or read straight on the page.
 *
 *   <StepShell headingId="hf-details" step={2} title="Your details" lead="…">…</StepShell>
 *   <StepShell headingId="hf-review" layout="page" title="Check it, then send">…</StepShell>
 */
export function StepShell({ layout = "step", children, ...intro }: StepShellProps) {
  return (
    <section
      aria-labelledby={intro.headingId}
      className={cn(
        "flex w-full min-w-0 flex-col",
        layout === "page" ? "gap-9 md:gap-12" : "gap-7 md:gap-9",
      )}
    >
      <StepIntro {...intro} />
      {layout === "page" ? (
        children
      ) : (
        <div className="flex w-full max-w-3xl flex-col gap-6">{children}</div>
      )}
    </section>
  );
}
