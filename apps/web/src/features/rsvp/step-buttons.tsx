import type { ReactNode } from "react";
import { cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { FormButton } from "@/components/form/form-button";
import { ButtonLink } from "@/components/site/button-link";

import { useRsvpCopy } from "./rsvp-copy";

type Back =
  | { readonly backTo: string }
  /** Back within the page itself, where there is no address to go to. */
  | { readonly onBack: () => void };

export type StepButtonsProps = Back & {
  /** The step's one action; nothing where the page has it higher up. */
  readonly children?: ReactNode;
};

/**
 * The way back and a step's action beside it, at the foot of the page (ARsvp2).
 *
 *   <StepButtons backTo={RSVP_ROUTES.household}><FormButton onClick={next}>Next, meals</FormButton></StepButtons>
 */
export function StepButtons({ children, ...back }: StepButtonsProps) {
  const { steps } = useRsvpCopy();
  return (
    <div className="flex items-stretch gap-2.5 lg:flex-wrap lg:gap-3">
      {"backTo" in back ? (
        <ButtonLink href={back.backTo} variant="secondary" size="lg" className="self-stretch">
          {steps.back}
        </ButtonLink>
      ) : (
        <FormButton variant="secondary" size="lg" isWide onClick={back.onBack}>
          {steps.back}
        </FormButton>
      )}
      {children ? (
        <div className="flex min-w-0 flex-1 flex-col lg:min-w-56 lg:flex-none">{children}</div>
      ) : null}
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
    <div className="flex flex-col gap-3 lg:gap-4">
      <p className="flex items-start gap-2.5">
        <SiteIcon name="lock" className="mt-0.5 size-4.5 text-accent" />
        <span className={cn(textStyles({ variant: "subheading" }), "text-pretty text-md")}>
          {words}
        </span>
      </p>
      {children}
    </div>
  );
}
