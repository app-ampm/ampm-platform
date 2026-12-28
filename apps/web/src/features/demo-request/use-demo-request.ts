import { useReducer, type Dispatch } from "react";
import { useOpenDemo, useRequestDemo, useSendDemoCodeAgain } from "@ampm/api-client";
import {
  demoCodeRequest,
  isAppError,
  type DemoCodeSent,
  type DemoOpened,
  type LeadEnquiryRequest,
} from "@ampm/core";

import { portalUrl } from "@/components/site/site-links";
import { ANALYTICS_EVENTS, trackEvent } from "@/features/analytics/track-event";
import { callRefusalOf } from "@/lib/call-refusal";
import { leaveTo } from "@/lib/leave-to";

import { DEMO_REQUEST_COPY as COPY } from "./demo-request-copy";
import {
  DEMO_FORM,
  demoReducer,
  type DemoEvent,
  type DemoNotice,
  type DemoState,
} from "./demo-request.state";

/**
 * The portal's page that takes the one-time entry (`apps/mobile/src/app/demo.tsx`). The entry travels after the `#`, which
 * no server and no referrer is ever sent (D-232).
 *
 * @example
 * demoEntryUrl("abc"); // "https://portal…/demo#token=abc"
 */
export function demoEntryUrl(entry: string): string {
  return portalUrl(`/demo#token=${encodeURIComponent(entry)}`);
}

const resendAtOf = (sent: DemoCodeSent) => Date.now() + sent.resendAfterSeconds * 1000;

/** What a failed call says over the code, and which button waits when the API said how long. */
function noticeOf(error: unknown, holds: NonNullable<DemoNotice["holds"]>): DemoNotice {
  const refusal = callRefusalOf(error, COPY.errors);
  const retryAt = refusal.kind === "wait" ? Date.now() + refusal.seconds * 1000 : undefined;
  return { message: refusal.message, holds, retryAt };
}

/** The request has had all its codes, or is finished: only the form is left. */
function isSpent(error: unknown): boolean {
  return isAppError(error) && error.code === "conflict";
}

/**
 * What the form says over its button of a failed send. A field's own refusal is said on the field, all but the bot check's,
 * which has none.
 */
function formRefusalOf(error: unknown): string | undefined {
  if (!error) return undefined;
  const refusal = callRefusalOf(error, COPY.errors);
  if (refusal.kind !== "field") return refusal.message;
  return refusal.field === "botToken" ? COPY.botCheckRefused : undefined;
}

/** The form's own send. A refusal of one field goes to that field, the rest over the button. */
function useAsk(state: DemoState, dispatch: Dispatch<DemoEvent>) {
  const request = useRequestDemo();
  const ask = (enquiry: LeadEnquiryRequest, onField: (field: string, message: string) => void) => {
    const replaces = state.step === "form" ? state.replaces : undefined;
    const body = replaces === undefined ? enquiry : { ...enquiry, replaces };
    request.mutate(body, {
      onSuccess: (sent) => {
        dispatch({ type: "sent", asked: { request: enquiry, sent, resendAt: resendAtOf(sent) } });
        trackEvent(ANALYTICS_EVENTS.demoRequested);
      },
      onError: (error) => {
        const refusal = callRefusalOf(error, COPY.errors);
        if (refusal.kind === "field") onField(refusal.field, refusal.message);
      },
    });
  };
  return { ask, request };
}

/** The code typed back, and another one asked for. */
function useCode(state: DemoState, dispatch: Dispatch<DemoEvent>) {
  const open = useOpenDemo();
  const again = useSendDemoCodeAgain();

  function onOpened(opened: DemoOpened): void {
    dispatch({ type: "opened", opened });
    if (opened.outcome !== "open") return;
    trackEvent(ANALYTICS_EVENTS.demoOpened);
    leaveTo(demoEntryUrl(opened.entry));
  }
  function verify(): void {
    if (state.step !== "code") return;
    const typed = demoCodeRequest.safeParse({ code: state.code });
    const [issue] = typed.error?.issues ?? [];
    if (!typed.success) return dispatch({ type: "codeRefused", message: issue?.message ?? "" });
    open.mutate(
      { requestId: state.asked.sent.requestId, code: typed.data.code },
      {
        onSuccess: onOpened,
        onError: (error) =>
          isAppError(error) && error.code === "unauthenticated"
            ? dispatch({ type: "codeRefused", message: error.message })
            : dispatch({ type: "noticed", notice: noticeOf(error, "verify") }),
      },
    );
  }
  function resend(): void {
    if (state.step !== "code") return;
    again.mutate(state.asked.sent.requestId, {
      onSuccess: (sent) => dispatch({ type: "resent", sent, resendAt: resendAtOf(sent) }),
      onError: (error) =>
        isSpent(error) && isAppError(error)
          ? dispatch({ type: "backToForm", refusal: error.message })
          : dispatch({ type: "noticed", notice: noticeOf(error, "resend") }),
    });
  }
  return { verify, resend, isVerifying: open.isPending, isResending: again.isPending };
}

/**
 * The demo asked for on the enquiry form (Flow 1, D-442): the form's send, the code typed back, a new code, going back to
 * correct the details, and then the way into the portal, which the page takes by itself.
 *
 *   const demo = useDemoRequest();
 *   demo.ask(request, (field, message) => setErrors({ [field]: message }));
 */
export function useDemoRequest() {
  const [state, dispatch] = useReducer(demoReducer, DEMO_FORM);
  const { ask, request } = useAsk(state, dispatch);
  const code = useCode(state, dispatch);
  return {
    state,
    ask,
    isAsking: request.isPending,
    /** What the form says over its button. */
    formRefusal:
      formRefusalOf(request.error) ?? (state.step === "form" ? state.refusal : undefined),
    ...code,
    type: (typed: string) => dispatch({ type: "typed", code: typed }),
    backToForm: () => {
      request.reset();
      dispatch({ type: "backToForm" });
    },
  };
}

export type DemoRequestControl = ReturnType<typeof useDemoRequest>;
