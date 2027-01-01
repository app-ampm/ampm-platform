import { useEffect, useRef, type ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

export interface StepHeadingProps {
  readonly id: string;
  /** Its words, or a couple’s names as they are drawn. */
  readonly title: ReactNode;
  /** Moves focus here as the step appears, so a screen reader starts at the new step. */
  readonly isFocusedOnShow?: boolean | undefined;
  /** Its size, where it is not 42 on a phone and 50 at a desk: `text-5.5xl lg:text-6.5xl`. */
  readonly className?: string | undefined;
}

/**
 * The one h1 of a page that is one step of several, in the display face, focusable by the page only.
 *
 *   <StepHeading id="rsvp-coming" title="Who’s coming to what?" />
 */
export function StepHeading({ id, title, isFocusedOnShow = true, className }: StepHeadingProps) {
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
        className,
      )}
    >
      {title}
    </h1>
  );
}
