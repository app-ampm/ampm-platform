import type { ReactNode } from "react";
import { calloutStyles, cn, textStyles } from "@ampm/ui/styles";

import { FormButton } from "@/components/form/form-button";
import {
  WaitButton as SharedWaitButton,
  type WaitButtonProps,
} from "@/components/form/wait-button";

import type { StepNotice } from "./flow";
import { HOTEL_FORM_COPY as COPY } from "./hotel-form-copy";

export { FormButton } from "@/components/form/form-button";

/*
 * The small pieces every step of the hotel form shares: its buttons, the notice that carries a refusal,
 * and the help line. Plain DOM with the kit's recipes (festival-night.md §5).
 */

/**
 * The shared WaitButton in the form's words.
 *
 *   <WaitButton type="submit" retryAt={waitFor(notice, "verify")} words="Continue" busyWords="Checking…" />
 */
export function WaitButton(props: Omit<WaitButtonProps, "waitWords">) {
  return <SharedWaitButton {...props} waitWords={COPY.errors.retryIn} />;
}

/**
 * A refusal or a reason to ask again, on gold, announced as it appears. A changed privacy notice
 * adds the way on: reloading the page (the link stays in the tab).
 *
 *   <FormNotice notice={state.notice} />
 */
export function FormNotice({ notice }: { readonly notice: StepNotice }) {
  return (
    <div role="alert" className={cn(calloutStyles({ look: "needs" }), "flex-col")}>
      <p className={textStyles({ variant: "body", tone: "primary" })}>{notice.message}</p>
      {notice.isReload ? (
        <FormButton variant="secondary" onClick={() => window.location.reload()}>
          {COPY.errors.reload}
        </FormButton>
      ) : null}
    </div>
  );
}

/** "Need help?" and AMPM's help contact, or whom to ask while AMPM has set none. */
export function HelpLine({ helpContact }: { readonly helpContact: string | null }) {
  return (
    <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>
      {`${COPY.helpPrefix} ${helpContact ?? COPY.helpFallback}`}
    </p>
  );
}

/** A quiet line of facts (the link's end, the in-app browser hint). */
export function QuietLine({ children }: { readonly children: ReactNode }) {
  return <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>{children}</p>;
}
