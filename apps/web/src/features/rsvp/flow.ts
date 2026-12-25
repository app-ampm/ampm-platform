import type {
  GuestLinkScope,
  GuestLinkSide,
  RsvpContact,
  RsvpLinkState,
  RsvpOpenAnswer,
  RsvpWedding,
} from "@ampm/core";

import type { CallRefusal } from "@/lib/call-refusal";

import type { KeptSession } from "./rsvp-session";

/*
 * Where a guest's pages stand: the link being opened, open, or no longer working, and the household's session once it
 * is found. Every page is drawn from this one state, held by the layout, so moving between them asks nothing again.
 */

/** Something to say over a page, and when its call may be made again (Retry-After, on this device's clock). */
export interface RsvpNotice {
  readonly message: string;
  readonly retryAt: number | null;
}

/** An invitation whose link opens. */
export interface OpenInvitation {
  readonly secret: string;
  readonly scope: GuestLinkScope;
  readonly side: GuestLinkSide | null;
  readonly wedding: RsvpWedding;
  readonly contact: RsvpContact | null;
}

export type RsvpPhase =
  /** `attempt` tells one opening from the next, so each opens the link once. */
  | { readonly kind: "opening"; readonly attempt: number }
  | { readonly kind: "no_link" }
  | { readonly kind: "unreachable"; readonly notice: RsvpNotice }
  | {
      readonly kind: "gone";
      readonly secret: string;
      readonly state: Exclude<RsvpLinkState, "open">;
      readonly contact: RsvpContact | null;
    }
  | { readonly kind: "open"; readonly invitation: OpenInvitation };

export interface RsvpFlowState {
  readonly phase: RsvpPhase;
  readonly session: KeptSession | null;
  /** Why the guest is back at the start: the session ended meanwhile. */
  readonly notice: string | null;
  readonly attempts: number;
}

export const INITIAL_FLOW: RsvpFlowState = {
  phase: { kind: "opening", attempt: 0 },
  session: null,
  notice: null,
  attempts: 0,
};

export type RsvpFlowEvent =
  | { readonly type: "no_link" }
  | {
      readonly type: "opened";
      readonly secret: string;
      readonly answer: RsvpOpenAnswer;
      readonly session: KeptSession | null;
    }
  | { readonly type: "open_failed"; readonly notice: RsvpNotice }
  | { readonly type: "session"; readonly session: KeptSession | null }
  /** Opens the link again: "Try again", another link in the same tab, or a session that was refused. */
  | { readonly type: "reopen"; readonly notice: string | null };

/** What an opened link shows. An open one says whose wedding it is, or it is no invitation. */
function phaseOf(secret: string, answer: RsvpOpenAnswer): RsvpPhase {
  const { state, scope, side, wedding, contact } = answer;
  if (state !== "open") return { kind: "gone", secret, state, contact };
  if (scope === null || wedding === null)
    return { kind: "gone", secret, state: "unknown", contact };
  return { kind: "open", invitation: { secret, scope, side, wedding, contact } };
}

/** The next state of the pages. */
export function flowReducer(state: RsvpFlowState, event: RsvpFlowEvent): RsvpFlowState {
  switch (event.type) {
    case "no_link":
      return { ...state, phase: { kind: "no_link" }, session: null };
    case "opened": {
      const phase = phaseOf(event.secret, event.answer);
      return { ...state, phase, session: phase.kind === "open" ? event.session : null };
    }
    case "open_failed":
      return { ...state, phase: { kind: "unreachable", notice: event.notice } };
    case "session":
      return { ...state, session: event.session, notice: null };
    case "reopen": {
      const attempts = state.attempts + 1;
      const phase = { kind: "opening", attempt: attempts } as const;
      return { phase, session: null, notice: event.notice, attempts };
    }
  }
}

/**
 * A refused call as a notice over the page.
 *
 * @example
 * noticeOf({ kind: "wait", message, seconds: 30 }, Date.now()); // { message, retryAt }
 */
export const noticeOf = (refusal: CallRefusal, now: number): RsvpNotice => ({
  message: refusal.message,
  retryAt: refusal.kind === "wait" ? now + refusal.seconds * 1000 : null,
});
