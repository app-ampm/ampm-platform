import { useEffect, useRef, type ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

import { ArchImage } from "@/components/site/arch-image";

import { formCardStyles } from "./form-card.styles";
import { StepProgress } from "./step-progress";

export interface StepShellProps {
  /** The heading's id; the page's section is the region it names. */
  readonly headingId: string;
  readonly title: string;
  /** Over the heading, where the page has no list of sections beside it ("Section 4 of 7"). */
  readonly place?: string | undefined;
  /** 1 to 3: the sign-in step on screen, drawn as the numbered stepper. */
  readonly step?: number | undefined;
  readonly lead?: ReactNode;
  /**
   * Moves focus to the heading when the step appears, so a screen reader starts at the new step; false
   * where a field takes focus instead (the code field, for the phone's SMS code autofill).
   */
  readonly isFocusedOnShow?: boolean | undefined;
  /**
   * step (default): one cream card under the heading, the garden in its arch beside it at a desk
   * (Hotel-1-Start). page: the heading, then the page's own cards.
   */
  readonly layout?: "step" | "page" | undefined;
  /** Beside the heading at a desk, under it on a phone: the page's one gold action, or its drawing. */
  readonly beside?: ReactNode;
  readonly children: ReactNode;
}

/** The page's one h1, in the display face, focusable by the page only. */
function StepHeading({
  id,
  title,
  isFocusedOnShow,
}: {
  readonly id: string;
  readonly title: string;
  readonly isFocusedOnShow: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (isFocusedOnShow) heading.current?.focus();
  }, [id, isFocusedOnShow]);
  return (
    <h1
      ref={heading}
      id={id}
      tabIndex={-1}
      className={cn(
        textStyles({ variant: "title" }),
        "text-balance break-words outline-none lg:text-5.5xl",
      )}
    >
      {title}
    </h1>
  );
}

/** Where the person is, the heading and its line, and what stands beside them. */
function StepIntro(props: Omit<StepShellProps, "layout" | "children">) {
  const { headingId, title, place, step, lead, isFocusedOnShow = true, beside } = props;
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-6">
      <div className="flex min-w-0 flex-col gap-2.5">
        {step === undefined ? null : <StepProgress step={step} />}
        {place ? (
          <p className={cn(textStyles({ variant: "label", tone: "muted" }), "lg:hidden")}>
            {place}
          </p>
        ) : null}
        <StepHeading id={headingId} title={title} isFocusedOnShow={isFocusedOnShow} />
        {lead ? (
          <p className={cn(textStyles({ tone: "muted" }), "max-w-3xl text-pretty md:text-lg")}>
            {lead}
          </p>
        ) : null}
      </div>
      {beside}
    </header>
  );
}

/**
 * A page of the hotel form: the page's one h1 and its line on the pearl page, then what is filled in or
 * read on cream cards (Hotel-1-Start to Hotel-5-Status).
 *
 *   <StepShell headingId="hf-details" step={2} title="Your details" lead="…">…</StepShell>
 *   <StepShell headingId="hf-review" layout="page" title="Check it, then send">…</StepShell>
 */
export function StepShell({ layout = "step", children, ...intro }: StepShellProps) {
  if (layout === "page")
    return (
      <section
        aria-labelledby={intro.headingId}
        className="flex w-full min-w-0 flex-col gap-4.5 md:gap-5.5"
      >
        <StepIntro {...intro} />
        {children}
      </section>
    );
  return (
    <section
      aria-labelledby={intro.headingId}
      className="flex w-full flex-col lg:flex-row lg:items-start lg:gap-14"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-4.5 md:gap-5.5">
        <StepIntro {...intro} />
        <div className={cn(formCardStyles, "gap-5")}>{children}</div>
      </div>
      <ArchImage
        name="garden"
        width={340}
        height={370}
        edge="peacock"
        className="hidden lg:mt-12 lg:block"
      />
    </section>
  );
}
