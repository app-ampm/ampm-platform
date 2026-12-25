import { useCallback, useRef, useState } from "react";

import type { SessionStore } from "@/lib/tab-link";

import {
  EMPTY_DRAFT,
  keepDraft,
  readDraft,
  withAnswer,
  type ComingAnswer,
  type RsvpDraft,
  type Who,
} from "./rsvp-draft";

/** What the guest typed and chose so far, and how to change it. */
export interface RsvpDrafting {
  readonly draft: RsvpDraft;
  /** Reads what the tab kept from before a refresh, once the link is taken. */
  readonly load: (storage: SessionStore | null) => void;
  readonly setWho: (who: Who) => void;
  readonly answer: (answer: ComingAnswer) => void;
}

/**
 * The answers not sent yet, kept in the tab with every change (AC-26.2).
 *
 *   const { draft, answer } = useRsvpDraft();
 */
export function useRsvpDraft(): RsvpDrafting {
  const storage = useRef<SessionStore | null>(null);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  // Two presses can come before a render: each starts from the last one's draft.
  const latest = useRef(draft);
  const put = useCallback((next: RsvpDraft) => {
    latest.current = next;
    setDraft(next);
  }, []);
  const change = useCallback(
    (next: RsvpDraft) => {
      put(next);
      keepDraft(storage.current, next);
    },
    [put],
  );
  const load = useCallback(
    (from: SessionStore | null) => {
      storage.current = from;
      put(readDraft(from));
    },
    [put],
  );
  const setWho = useCallback((who: Who) => change({ ...latest.current, who }), [change]);
  const answer = useCallback(
    (one: ComingAnswer) => change(withAnswer(latest.current, one)),
    [change],
  );
  return { draft, load, setWho, answer };
}
