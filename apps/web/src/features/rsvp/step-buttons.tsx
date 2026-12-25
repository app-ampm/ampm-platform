import type { ReactNode } from "react";
import { cn, textStyles } from "@ampm/ui/styles";

import { ButtonLink } from "@/components/site/button-link";

import { useRsvpCopy } from "./rsvp-copy";

/**
 * A step's action at the foot of the page. Back stands beside it at a desk, where the arrow over the page is not drawn.
 *
 *   <StepButtons backTo={RSVP_ROUTES.household}><FormButton onClick={next}>Next, meals</FormButton></StepButtons>
 */
export function StepButtons({
  backTo,
  children,
}: {
  readonly backTo: string;
  readonly children: ReactNode;
}) {
  const { steps } = useRsvpCopy();
  return (
    <div className="flex items-center justify-between gap-4">
      <ButtonLink href={backTo} variant="secondary" className="hidden lg:inline-flex">
        {steps.back}
      </ButtonLink>
      <div className="flex w-full flex-col lg:w-64">{children}</div>
    </div>
  );
}

/** What a step's action means, on a line over it: "Once sent, only the RSVP team can change it." */
export function FootNote({
  words,
  children,
}: {
  readonly words: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2.5 lg:gap-4">
      <p
        className={cn(
          textStyles({ variant: "bodySmall", tone: "muted" }),
          "text-center lg:text-left",
        )}
      >
        {words}
      </p>
      {children}
    </div>
  );
}
