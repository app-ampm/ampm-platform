import { formatDay, type IdentityDocument, type IdentityDocumentKind } from "@ampm/core";

/* What the team reads of a guest's identity document before it is opened (TW-51, D-393). Pure words, no fetching. */

export const IDENTITY_KIND_WORDS: Readonly<Record<IdentityDocumentKind, string>> = {
  passport: "Passport",
  voter_id: "Voter ID",
  driving_licence: "Driving licence",
  other: "Something else",
};

/** What it is: "Passport", or the name it was given where AMPM has none for it. */
export const identityName = ({ kind, otherName }: Pick<IdentityDocument, "kind" | "otherName">) =>
  otherName ?? IDENTITY_KIND_WORDS[kind];

/** Who sent it, and when: "Sent by them on 12 Dec 2026". */
export const identitySentWords = ({
  sentBy,
  sentAt,
}: Pick<IdentityDocument, "sentBy" | "sentAt">) =>
  `${sentBy === "guest" ? "Sent by them" : "Added by the team"} on ${formatDay(sentAt)}`;
