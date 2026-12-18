import {
  formatDay,
  isConsentedLegalKind,
  type LegalDocumentAdminView,
  type LegalDocumentKind,
} from "@ampm/core";

/*
 * The words the legal texts screen (D-242) puts on the privacy notice, the terms and the refund page.
 */

/** The screen's three tabs, one per text, in the footer's order. */
export const LEGAL_TABS = [
  { value: "privacy", label: "Privacy notice" },
  { value: "terms", label: "Terms" },
  { value: "refunds", label: "Refunds" },
] as const;

export function isLegalTab(value: string): value is LegalDocumentKind {
  return LEGAL_TABS.some((tab) => tab.value === value);
}

export const LEGAL_KIND_LABEL: Record<LegalDocumentKind, string> = {
  privacy: "Privacy notice",
  terms: "Terms",
  refunds: "Refund page",
};

/** How a text is written in the editor; the website and the preview lay it out the same way. */
export const LEGAL_FORMAT_HELP =
  "Start a line with ## for a heading and - for a list item; leave a blank line between paragraphs.";

/** One text's versions: the one in force, the draft being written, and the older published ones. */
export interface LegalTextVersions {
  readonly inForce: LegalDocumentAdminView | null;
  readonly draft: LegalDocumentAdminView | null;
  readonly history: readonly LegalDocumentAdminView[];
}

export function versionsOf(
  items: readonly LegalDocumentAdminView[],
  kind: LegalDocumentKind,
): LegalTextVersions {
  const mine = items.filter((item) => item.kind === kind);
  return {
    inForce: mine.find((item) => item.inForce) ?? null,
    draft: mine.find((item) => item.status === "draft") ?? null,
    history: mine.filter((item) => item.status === "published" && !item.inForce),
  };
}

/** "Version 2027-01 · published 2 Jan 2027 by Asha Rao". */
export function publishedLine(document: LegalDocumentAdminView): string {
  const when = document.publishedAt ? ` · published ${formatDay(document.publishedAt)}` : "";
  const who = document.publishedByName ? ` by ${document.publishedByName}` : "";
  return `Version ${document.version}${when}${who}`;
}

/** "Version 2027-02 · last changed 3 Jan 2027". */
export function draftLine(document: LegalDocumentAdminView): string {
  return `Version ${document.version} · last changed ${formatDay(document.updatedAt)}`;
}

/** What the website shows while nothing of this kind is published. */
export function unpublishedLine(kind: LegalDocumentKind): string {
  return kind === "refunds"
    ? "Nothing published yet: the website states that the subscription is non-refundable."
    : "Nothing published yet: the website says AMPM publishes this text before launch.";
}

/** What publishing does, said before the Super Admin confirms it. */
export function publishWarning(kind: LegalDocumentKind, version: string): string {
  if (!isConsentedLegalKind(kind)) {
    return `Version ${version} replaces the refund page on the website at once.`;
  }
  return `Version ${version} goes on the website at once, and everyone who signs in (you included) is asked to accept it before they continue.`;
}
