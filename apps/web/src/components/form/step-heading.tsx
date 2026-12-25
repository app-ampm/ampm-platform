import { useEffect, useRef } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

export interface StepHeadingProps {
  readonly id: string;
  readonly title: string;
  /** Moves focus here as the step appears, so a screen reader starts at the new step. */
  readonly isFocusedOnShow?: boolean | undefined;
}

/**
 * The one h1 of a page that is one step of several, in the display face, focusable by the page only.
 *
 *   <StepHeading id="rsvp-coming" title="Who’s coming to what?" />
 */
export function StepHeading({ id, title, isFocusedOnShow = true }: StepHeadingProps) {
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
