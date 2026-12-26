import { z } from "zod";

import { isoDateTime, storableText, uuid } from "./common";
import { clientSide } from "./identity";
import { indianPhone } from "./leads";

/*
 * Contracts for the people on a wedding (TW-33, phase 2 slice 1d, D-309): AMPM's own team, and the two
 * representatives who sign in for the family, one for each side (Q5). Staff only. A representative's email
 * and mobile are here because they are what the person signs in with; nothing else about them is.
 */

export type ClientSide = z.infer<typeof clientSide>;

/** Q5: one representative for the bride's side and one for the groom's, and nobody else. */
export const MAX_WEDDING_REPRESENTATIVES = 2;

/** One of AMPM's people on a wedding. */
export const weddingTeamMember = z.object({
  userId: uuid,
  name: z.string(),
  /** Runs the wedding; the others work on it. */
  isLead: z.boolean(),
  /** What they do at AMPM: the names of their roles. */
  roleNames: z.array(z.string()),
  /** Whether the wedding could be given to them to run. */
  canLead: z.boolean(),
  /** Their role opens every wedding, so taking them off the team does not close this one to them. */
  seesEveryWedding: z.boolean(),
  /** Their role opens a guest's identity documents once the Super Admin lets them on this wedding (P-5, D-392). */
  mayBeGivenIdentity: z.boolean(),
  /** And they were let. */
  readsIdentity: z.boolean(),
});
export type WeddingTeamMember = z.infer<typeof weddingTeamMember>;

/** A wedding's team: whoever runs it first, then the others by name. */
export const weddingTeam = z.object({ items: z.array(weddingTeamMember) });
export type WeddingTeam = z.infer<typeof weddingTeam>;

/** The staff who could join a wedding's team, by name; none of them on it already. */
export const weddingTeamOptionList = z.object({
  items: z.array(z.object({ id: uuid, name: z.string(), roleNames: z.array(z.string()) })),
});
export type WeddingTeamOptionList = z.infer<typeof weddingTeamOptionList>;

export const weddingTeamAddRequest = z.object({ userId: uuid }).strict();
export type WeddingTeamAddRequest = z.infer<typeof weddingTeamAddRequest>;

/** Lets one of them open the guests' identity documents, or no longer. */
export const weddingTeamIdentityRequest = z.object({ isAllowed: z.boolean() }).strict();
export type WeddingTeamIdentityRequest = z.infer<typeof weddingTeamIdentityRequest>;

/** One of the two who sign in for the family. */
export const weddingRepresentative = z.object({
  userId: uuid,
  name: z.string(),
  /** Null only for one who joined before a side was asked for. */
  clientSide: clientSide.nullable(),
  /** Who they are to the couple, as the client's record has it ("Father of the bride"). */
  relation: z.string().nullable(),
  email: z.string(),
  phone: z.string().nullable(),
  /** `invited` until they open the invitation and sign in. */
  status: z.enum(["invited", "active"]),
  invitedAt: isoDateTime.nullable(),
  /**
   * Whether they could still sign in if they were taken off this wedding: the client's main contact can,
   * and someone on another wedding of theirs. Anyone else's sign-in ends with it.
   */
  keepsSignIn: z.boolean(),
});
export type WeddingRepresentative = z.infer<typeof weddingRepresentative>;

/** A wedding's representatives, the bride's side first. */
export const weddingFamily = z.object({ items: z.array(weddingRepresentative) });
export type WeddingFamily = z.infer<typeof weddingFamily>;

/** Whether a person has a sign-in: none yet, one they have not opened, or one they use. */
export const signInState = z.enum(["none", "invited", "active"]);
export type SignInState = z.infer<typeof signInState>;

/** The client's own people who could represent this wedding, in the order they were recorded. */
export const weddingFamilyOption = z.object({
  contactId: uuid,
  name: z.string(),
  relation: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  signIn: signInState,
});
export type WeddingFamilyOption = z.infer<typeof weddingFamilyOption>;
export const weddingFamilyOptionList = z.object({ items: z.array(weddingFamilyOption) });
export type WeddingFamilyOptionList = z.infer<typeof weddingFamilyOptionList>;

const signInEmail = storableText().toLowerCase().pipe(z.email().max(255));

/**
 * Ask someone to represent the family on a wedding: one of the client's people, or someone new to AMPM,
 * who is recorded with the client as well. They sign in with a code sent to their mobile, so one with no
 * sign-in needs an email for the invitation and a mobile for the code; those AMPM already has may be
 * left out.
 *
 * @example
 * weddingRepresentativeAddRequest.parse({ kind: "contact", contactId, clientSide: "bride" });
 */
export const weddingRepresentativeAddRequest = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("contact"),
      contactId: uuid,
      clientSide,
      email: signInEmail.optional(),
      phone: indianPhone.optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("new"),
      clientSide,
      name: storableText().min(1).max(255),
      relation: storableText().min(1).max(255),
      email: signInEmail,
      phone: indianPhone,
    })
    .strict(),
]);
export type WeddingRepresentativeAddRequest = z.infer<typeof weddingRepresentativeAddRequest>;
/** The same as a form sends it, before a mobile is put in its full form. */
export type WeddingRepresentativeAddInput = z.input<typeof weddingRepresentativeAddRequest>;

/**
 * What became of the invitation: on its way, not sent (it can be sent again), or not needed because they
 * already sign in and the wedding is open to them at once.
 */
export const weddingInvitation = z.enum(["sent", "not_sent", "not_needed"]);
export type WeddingInvitation = z.infer<typeof weddingInvitation>;

/** The family as it now stands, and what became of the invitation. */
export const weddingFamilyInviteResponse = weddingFamily.extend({ invitation: weddingInvitation });
export type WeddingFamilyInviteResponse = z.infer<typeof weddingFamilyInviteResponse>;
