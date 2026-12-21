import { Fragment } from "react";

import { stepConnectorStyles, stepMarkerStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { HOTEL_FORM_COPY as COPY } from "./hotel-form-copy";

/** The identity step's three steps: welcome, your details, your code. */
export const IDENTITY_STEP_COUNT = 3;

const STEPS = Array.from({ length: IDENTITY_STEP_COUNT }, (_, index) => index + 1);

/** One numbered step: a tick once done, gold now, one step in after. */
function StepMarker({ number, step }: { readonly number: number; readonly step: number }) {
  const state = number < step ? "done" : number === step ? "current" : "upcoming";
  return (
    <span className={stepMarkerStyles({ size: "lg", state })}>
      {state === "done" ? (
        <SiteIcon name="check" className="size-4 text-highlight-ink" />
      ) : (
        <span
          className={textStyles({
            variant: "label",
            tone: state === "current" ? "onBrand" : "primary",
          })}
        >
          {number}
        </span>
      )}
    </span>
  );
}

/**
 * Where the person is in signing in: the numbered stepper (festival-night.md §5, Stepper) for sight, and
 * "Step 2 of 3" in words.
 *
 *   <StepProgress step={2} />
 */
export function StepProgress({ step }: { readonly step: number }) {
  return (
    <div className="flex flex-row items-center gap-3.5">
      <div aria-hidden className="flex w-40 flex-row items-center gap-1.5">
        {STEPS.map((number) => (
          <Fragment key={number}>
            {number === 1 ? null : (
              <span
                className={stepConnectorStyles({ state: number <= step ? "done" : "pending" })}
              />
            )}
            <StepMarker number={number} step={step} />
          </Fragment>
        ))}
      </div>
      <p className={textStyles({ variant: "label", tone: "muted" })}>
        {COPY.step(step, IDENTITY_STEP_COUNT)}
      </p>
    </div>
  );
}
