import { describe, expect, it } from "vitest";

import type { LinkHost, SessionStore } from "@/lib/tab-link";

import { EMPTY_DRAFT, keepDraft, readDraft, withAnswer } from "./rsvp-draft";
import {
  keepSession,
  readSession,
  RSVP_CODE_KEY,
  RSVP_DRAFT_KEY,
  RSVP_LINK_KEY,
  RSVP_SESSION_KEY,
  takeRsvpLink,
} from "./rsvp-session";
import { SECRET, SESSION } from "./rsvp.test-utils";

/* What a guest's tab keeps, and when it lets go of it (AC-26.2; D-367). */

function tab(kept: Record<string, string> = {}): SessionStore & { readonly kept: typeof kept } {
  return {
    kept,
    getItem: (key) => kept[key] ?? null,
    setItem: (key, value) => void (kept[key] = value),
    removeItem: (key) => void delete kept[key],
  };
}
const host = (storage: SessionStore, hash: string): LinkHost => ({
  location: { hash, pathname: "/rsvp", search: "" },
  history: { state: null, replaceState: () => undefined },
  storage,
});
const session = {
  token: SESSION,
  household: { name: "The Kapoor household", guests: 4 },
  isConfirmed: true,
};

describe("a guest’s tab", () => {
  it("keeps the household and the answers over a refresh of the same link", () => {
    const storage = tab({ [RSVP_LINK_KEY]: SECRET });
    keepSession(storage, session);
    const answered = withAnswer(EMPTY_DRAFT, { guestId: "g", functionId: "f", isComing: false });
    keepDraft(storage, answered);
    expect(takeRsvpLink(host(storage, `#k=${SECRET}`))).toBe(SECRET);
    expect(readSession(storage)).toEqual(session);
    expect(readDraft(storage)).toEqual(answered);
  });

  it("forgets it all when another link opens in it: another household may be holding the phone", () => {
    const storage = tab({
      [RSVP_LINK_KEY]: "rvl_older",
      [RSVP_CODE_KEY]: "{}",
      [RSVP_SESSION_KEY]: "{}",
      [RSVP_DRAFT_KEY]: "{}",
    });
    takeRsvpLink(host(storage, `#k=${SECRET}`));
    expect(storage.kept).toEqual({ [RSVP_LINK_KEY]: SECRET });
  });

  it("starts empty on anything it can’t read", () => {
    const storage = tab({ [RSVP_SESSION_KEY]: "not json", [RSVP_DRAFT_KEY]: '{"who":1}' });
    expect(readSession(storage)).toBeNull();
    expect(readDraft(storage)).toBe(EMPTY_DRAFT);
    expect(readDraft(null)).toBe(EMPTY_DRAFT);
  });
});
