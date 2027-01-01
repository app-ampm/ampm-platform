import {
  formatNearDay,
  type ClientSide,
  type SignInState,
  type WeddingFamily,
  type WeddingFamilyOption,
  type WeddingInvitation,
  type WeddingRepresentative,
  type WeddingTeamMember,
} from "@ampm/core";

import { relationLabel } from "@/features/accounts/accounts.format";

import { sideOfRelation } from "./representative-form";

/*
 * The words of the people on a wedding (TW-33, Admin-Members): what each does, whether they have come in
 * yet, and what taking one off does. No fetching.
 */

const SIDES: readonly ClientSide[] = ["bride", "groom"];

/** "the bride’s side", as it is said inside a sentence. */
export const sideName = (side: ClientSide): string => `the ${side}’s side`;

/** What someone on the team does at AMPM; a person with no role yet says so. */
export const teamRoles = ({ roleNames }: Pick<WeddingTeamMember, "roleNames">): string =>
  roleNames.join(", ") || "No role yet";

/**
 * What one of the team is on this wedding: who runs it, and who was let open its guests' identity documents (D-392).
 *
 * @example
 * teamStanding({ isLead: true, readsIdentity: true }); // "Runs it. Opens identity documents"
 */
export const teamStanding = ({
  isLead,
  readsIdentity,
}: Pick<WeddingTeamMember, "isLead" | "readsIdentity">): string =>
  [isLead ? "Runs it" : null, readsIdentity ? "Opens identity documents" : null]
    .filter(Boolean)
    .join(". ") || "On the team";

/**
 * Who a representative is, and their side where that does not say it.
 *
 * @example
 * representativeRole({ relation: "Father of the bride", clientSide: "bride" }); // "Father of the bride"
 * representativeRole({ relation: "Uncle", clientSide: "groom" }); // "Uncle, the groom’s side"
 */
export function representativeRole({
  relation,
  clientSide,
}: Pick<WeddingRepresentative, "relation" | "clientSide">): string {
  const who = relation === null ? "Family" : relationLabel(relation);
  if (clientSide === null || sideOfRelation(who, SIDES) === clientSide) return who;
  return `${who}, ${sideName(clientSide)}`;
}

/** Said of one who has not come in yet: "Invited 22 December"; nothing of one who has. */
export function waitingWords(
  { status, invitedAt }: Pick<WeddingRepresentative, "status" | "invitedAt">,
  now: Date,
): string | undefined {
  if (status === "active") return undefined;
  return invitedAt ? `Invited ${formatNearDay(invitedAt, now)}` : "Invited";
}

/** The sides nobody speaks for yet; none once two do (Q5). */
export function openSides({ items }: WeddingFamily): readonly ClientSide[] {
  if (items.length >= SIDES.length) return [];
  return SIDES.filter((side) => !items.some(({ clientSide }) => clientSide === side));
}

const SIGN_IN: Readonly<Record<SignInState, string>> = {
  active: "signs in already",
  invited: "invited, not opened yet",
  none: "no sign-in yet",
};

/** One of the client's people, as a choice: "Father of the bride, no sign-in yet". */
export const optionLine = ({ relation, signIn }: WeddingFamilyOption): string =>
  `${relationLabel(relation)}, ${SIGN_IN[signIn]}`;

/** Where the invitation and the code go, for one AMPM knows already: only what it has of them. */
export function reachWords({ email, phone }: Pick<WeddingFamilyOption, "email" | "phone">): string {
  return [
    email ? `The invitation goes to ${email}.` : null,
    phone ? `They sign in with a code sent to ${phone}.` : null,
  ]
    .filter(Boolean)
    .join(" ");
}

/** What is said once someone was asked: whether the invitation is on its way. */
export function invitationResult(
  invitation: WeddingInvitation,
  name: string,
): { readonly title: string; readonly tone: "success" | "danger" } {
  if (invitation === "sent") return { title: `${name} has been invited`, tone: "success" };
  if (invitation === "not_needed") {
    return { title: `The wedding is open to ${name}`, tone: "success" };
  }
  return {
    title: `The invitation to ${name} didn’t go out. Send it again from their name.`,
    tone: "danger",
  };
}

/** What taking someone off the team does, said before it is done. */
export function leavingWords(
  { seesEveryWedding }: Pick<WeddingTeamMember, "seesEveryWedding">,
  isSelf: boolean,
): string {
  const who = isSelf ? "You" : "They";
  return seesEveryWedding
    ? `${who} still see it, as ${who.toLowerCase()} see every wedding.`
    : `${who} lose this wedding at once. What ${who.toLowerCase()} did stays.`;
}

/** What taking a representative off does, said before it is done. */
export function removalWords({
  status,
  keepsSignIn,
}: Pick<WeddingRepresentative, "status" | "keepsSignIn">): string {
  if (status === "invited") return "Their invitation stops working at once.";
  return keepsSignIn
    ? "They lose this wedding at once. They still sign in for the rest."
    : "They lose this wedding at once, and their sign-in ends with it.";
}
