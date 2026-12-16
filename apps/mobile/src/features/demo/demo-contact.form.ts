import type { DemoContactKind, DemoContactRequest } from "@ampm/core";

/** What the Talk to AMPM sheet holds while the prospect writes. */
export interface DemoContactDraft {
  readonly kind: DemoContactKind;
  readonly message: string;
  readonly preferredTime: string;
}

export function emptyDemoContact(kind: DemoContactKind): DemoContactDraft {
  return { kind, message: "", preferredTime: "" };
}

/** The two asks, as the sheet's chips name them. */
export const DEMO_CONTACT_KINDS: readonly DemoContactKind[] = ["call", "question"];

export function demoContactKindLabel(kind: DemoContactKind): string {
  return kind === "call" ? "Request a call" : "Ask a question";
}

/**
 * The request the draft makes, or why it cannot go yet: a question needs its text; a call may go with
 * neither a note nor a time. Blank fields are left out rather than sent empty.
 *
 *   buildDemoContact({ kind: "call", message: "", preferredTime: "Evenings" });
 *   // { ok: true, body: { kind: "call", preferredTime: "Evenings" } }
 */
export function buildDemoContact(
  draft: DemoContactDraft,
): { ok: true; body: DemoContactRequest } | { ok: false; error: string } {
  const message = draft.message.trim();
  const preferredTime = draft.preferredTime.trim();
  if (draft.kind === "question" && message === "")
    return { ok: false, error: "Write your question" };
  return {
    ok: true,
    body: {
      kind: draft.kind,
      ...(message ? { message } : {}),
      ...(draft.kind === "call" && preferredTime ? { preferredTime } : {}),
    },
  };
}
