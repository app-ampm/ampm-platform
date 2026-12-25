import { useCallback, useEffect, useEffectEvent, useReducer, useRef } from "react";
import { useForgetRsvp, useOpenInvitation } from "@ampm/api-client";
import { isAppError, rsvpSessionRefusalOf, type RsvpOpenAnswer } from "@ampm/core";

import { callRefusalOf, type CallRefusal } from "@/lib/call-refusal";
import { browserLinkHost, type SessionStore } from "@/lib/tab-link";
import { useLinkArrival } from "@/lib/use-link-arrival";

import { flowReducer, INITIAL_FLOW, noticeOf, type RsvpFlowState } from "./flow";
import { keepSession, readSession, takeRsvpLink, type KeptSession } from "./rsvp-session";
import { useRsvpCopy } from "./rsvp-copy";
import { useRsvpLanguage } from "./rsvp-language";

/** The link and the session, and what a page may do with them. */
export interface RsvpFlow {
  readonly state: RsvpFlowState;
  /** Opens the link again. */
  readonly reopen: () => void;
  /** The household somebody was found as, once they said it is theirs; null lets go of it. */
  readonly setSession: (session: KeptSession | null) => void;
  /**
   * What to show for a refused call; null when it is about the link or the session, which the flow answers by itself:
   * it lets go of the household and opens the link again, so the guest reads where things stand.
   */
  readonly take: (error: unknown) => CallRefusal | null;
}

/** An address AMPM knows nothing of, and the guest list switched off, look the same. */
const UNKNOWN: RsvpOpenAnswer = {
  state: "unknown",
  scope: null,
  side: null,
  language: null,
  wedding: null,
  contact: null,
};

/** The refusals that say no such link: a secret cut short, or no route at all. */
const isNoLink = (error: unknown): boolean =>
  isAppError(error) && (error.code === "not_found" || error.code === "validation_failed");

/** Whether a refusal is about the link or the session, not about what was sent. */
const isOfTheLink = (error: unknown): boolean =>
  isAppError(error) && (error.code === "conflict" || rsvpSessionRefusalOf(error) !== null);

interface Opening {
  readonly attempt: number | null;
  readonly dispatch: (event: Parameters<typeof flowReducer>[1]) => void;
  /** Hands on the tab's storage as soon as the link is taken: a new link has emptied it by then. */
  readonly onStorage: (storage: SessionStore | null) => void;
}

/** Takes the link out of the address bar and opens it, once for each attempt. */
function useOpening({ attempt, dispatch, onStorage }: Opening) {
  const { mutate: open } = useOpenInvitation();
  const { errors, said } = useRsvpCopy();
  const { suggest } = useRsvpLanguage();
  // In whichever language the page has by then: a change of it opens nothing again.
  const failed = useEffectEvent((error: unknown) =>
    dispatch({
      type: "open_failed",
      notice: noticeOf(callRefusalOf(error, { ...errors, said }), Date.now()),
    }),
  );
  useEffect(() => {
    if (attempt === null) return;
    const host = browserLinkHost();
    const secret = takeRsvpLink(host);
    onStorage(host.storage);
    if (secret === null) {
      dispatch({ type: "no_link" });
      return;
    }
    const opened = (answer: RsvpOpenAnswer) => {
      if (answer.language !== null) suggest(answer.language);
      dispatch({ type: "opened", secret, answer, session: readSession(host.storage) });
    };
    open(
      { token: secret },
      {
        onSuccess: opened,
        onError: (error) => (isNoLink(error) ? opened(UNKNOWN) : failed(error)),
      },
    );
  }, [attempt, dispatch, onStorage, open, suggest]);
}

/**
 * The link and the session of a guest's pages, run once by their layout.
 *
 *   const flow = useRsvpFlow(drafting.load);
 */
export function useRsvpFlow(onStorage: Opening["onStorage"]): RsvpFlow {
  const [state, dispatch] = useReducer(flowReducer, INITIAL_FLOW);
  const { errors, said } = useRsvpCopy();
  const storage = useRef<SessionStore | null>(null);
  const forget = useForgetRsvp();
  const hold = useCallback(
    (from: SessionStore | null) => {
      storage.current = from;
      onStorage(from);
    },
    [onStorage],
  );
  const attempt = state.phase.kind === "opening" ? state.phase.attempt : null;
  useOpening({ attempt, dispatch, onStorage: hold });
  const reopen = useCallback((notice: string | null) => dispatch({ type: "reopen", notice }), []);
  const again = useCallback(() => reopen(null), [reopen]);
  useLinkArrival(again);

  const setSession = useCallback(
    (session: KeptSession | null) => {
      keepSession(storage.current, session);
      if (session === null) forget();
      dispatch({ type: "session", session });
    },
    [forget],
  );
  const take = useCallback(
    (error: unknown) => {
      if (!isOfTheLink(error)) return callRefusalOf(error, { ...errors, said });
      setSession(null);
      reopen(isAppError(error) ? said(error.message) : null);
      return null;
    },
    [errors, reopen, said, setSession],
  );
  return { state, reopen: again, setSession, take };
}
