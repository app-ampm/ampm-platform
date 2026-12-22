import { Injectable } from "@nestjs/common";
import { errors, type ErrorDetail, type SignInState } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import { ClientUserService } from "../../../identity/client-user.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import { AccountInviteService, type Invitee } from "./account-invite.service.js";
import {
  AccountsRepository,
  type AccountContactRow,
  type AccountDetailRow,
} from "./accounts.repository.js";

/** One of a client's own people, and whether they sign in. */
export interface ClientPerson {
  readonly contactId: string;
  readonly name: string;
  readonly relation: string;
  readonly email: string | null;
  readonly phone: string | null;
  readonly userId: string | null;
  readonly signIn: SignInState;
  /** The client's main contact: the one whose sign-in is the client's own, whatever weddings they are on. */
  readonly isMain: boolean;
}

/** Who is to sign in: one of the client's people, or someone to record with them. */
export type SignInRequest =
  | {
      readonly kind: "contact";
      readonly contactId: string;
      readonly email?: string | undefined;
      readonly phone?: string | undefined;
    }
  | {
      readonly kind: "new";
      readonly name: string;
      readonly relation: string;
      readonly email: string;
      readonly phone: string;
    };

type Reach = Pick<Invitee, "name" | "email"> & { readonly phone: string };

/** What giving a person a sign-in comes to, once it is known that it will work. */
export type SignInPlan =
  /** They sign in already. */
  | { readonly kind: "ready"; readonly userId: string }
  /** They were invited and have not opened it: a new invitation replaces the old one. */
  | {
      readonly kind: "renew";
      readonly userId: string;
      readonly reach: Reach;
      readonly addsMobile: boolean;
    }
  /** They have none. `contact` is who they are to the client already, or null for someone new. */
  | {
      readonly kind: "make";
      readonly reach: Reach;
      readonly relation: string;
      readonly contact: AccountContactRow | null;
    };

/** A sign-in ready to use, or an invitation to send once the caller's transaction commits. */
export interface OpenedSignIn {
  readonly userId: string;
  /** Null for someone who signs in already. */
  readonly invitation: { readonly invitee: Invitee; readonly inviteToken: string } | null;
}

const EMAIL_NEEDED = "Give the email the invitation goes to";
const MOBILE_NEEDED = "Give their mobile: they sign in with a code sent to it";
const EMAIL_TAKEN = "Someone else already has this email";
const MOBILE_TAKEN = "Someone else already signs in with this mobile";
const ALREADY_THEIRS = "This is one of the client’s people already. Choose them from the list.";

/**
 * The sign-ins of a client's people, for the module that asks one of them to represent a wedding (D-309):
 * the one place an account's contact and their login are made, renewed and ended together, so a contact
 * never points at a login that is gone and nobody signs in without being one of the client's people.
 */
@Injectable()
export class ClientSignIns {
  constructor(
    private readonly accounts: AccountsRepository,
    private readonly invites: AccountInviteService,
    private readonly clientUsers: ClientUserService,
    private readonly audit: AuditService,
  ) {}

  /** The client's people, in the order they were recorded; none for an account that is not there. */
  async people(accountId: string): Promise<ClientPerson[]> {
    const account = await this.accounts.findById(accountId);
    if (!account) return [];
    const states = await this.clientUsers.signInStates(account.contacts.map((c) => c.userId));
    const main = mainSignIn(account);
    return account.contacts.map((contact) => ({
      contactId: contact.id,
      name: contact.name,
      relation: contact.relation,
      email: contact.email,
      phone: contact.phone,
      userId: contact.userId,
      signIn: (contact.userId && states.get(contact.userId)) || "none",
      isMain: contact.userId !== null && contact.userId === main,
    }));
  }

  /**
   * What it takes to give a person a sign-in: one of the client's people keeps what AMPM has of them and
   * takes what is missing; someone new will be recorded with the client. What cannot work is refused
   * here, naming its field, before anything is written.
   *
   * @example
   * const plan = await this.signIns.plan(accountId, { kind: "contact", contactId });
   * const opened = await this.signIns.open(accountId, plan, actorId, tx);
   */
  async plan(accountId: string, request: SignInRequest): Promise<SignInPlan> {
    if (request.kind === "new") return this.planNew(accountId, request);
    const contact = await this.accounts.findContact(accountId, request.contactId);
    if (!contact) throw refusal("contactId", "Choose one of this client’s people");
    const email = contact.email ?? request.email ?? null;
    const phone = contact.phone ?? request.phone ?? null;
    if (contact.userId) return this.planAgain(contact.userId, contact.name, phone);
    const reach = { name: contact.name, ...(await this.usable(email, phone)) };
    return { kind: "make", reach, relation: contact.relation, contact };
  }

  /** Carries the plan out in the caller's transaction, audited; the invitation goes out after it. */
  async open(
    accountId: string,
    plan: SignInPlan,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<OpenedSignIn> {
    if (plan.kind === "ready") return { userId: plan.userId, invitation: null };
    const invitee = { ...plan.reach, actorId };
    if (plan.kind === "renew") {
      const { userId, addsMobile } = plan;
      if (addsMobile) await this.clientUsers.setMobile(userId, invitee.phone, actorId, tx);
      return { userId, invitation: { invitee, inviteToken: await this.invites.renew(userId, tx) } };
    }
    const { userId, inviteToken } = await this.invites.mint(invitee, tx);
    await this.keep(accountId, plan, { userId, actorId }, tx);
    return { userId, invitation: { invitee, inviteToken } };
  }

  /** After commit: whether the invitation is on its way. */
  send({ userId, invitation }: OpenedSignIn): Promise<boolean> {
    if (!invitation) return Promise.resolve(false);
    const { invitee, inviteToken } = invitation;
    return this.invites.send(invitee, { userId, inviteToken });
  }

  /**
   * Ends a sign-in made for a wedding: the person stays one of the client's people, with none, and can
   * be invited again. The caller ends their sessions once this commits.
   */
  async end(userId: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    for (const contactId of await this.accounts.contactsWithLogin(userId, tx)) {
      const after = { userId: null };
      await this.accounts.updateContact(contactId, after, actorId, tx);
      await this.record("update", contactId, { before: { userId }, after }, tx);
    }
    await this.invites.withdraw(userId, actorId, tx);
  }

  private async planNew(
    accountId: string,
    { name, relation, email, phone }: Extract<SignInRequest, { kind: "new" }>,
  ): Promise<SignInPlan> {
    const account = await this.accounts.findById(accountId);
    if (account?.contacts.some((contact) => contact.email?.toLowerCase() === email)) {
      throw refusal("email", ALREADY_THEIRS);
    }
    const reach = { name, ...(await this.usable(email, phone)) };
    return { kind: "make", reach, relation, contact: null };
  }

  /**
   * The plan for someone with a sign-in: ready if they use it, else a new invitation. `knownPhone` is
   * taken when the sign-in was made without a mobile.
   */
  async planAgain(
    userId: string,
    name: string,
    knownPhone: string | null = null,
  ): Promise<SignInPlan> {
    const login = await this.clientUsers.find(userId);
    if (!login) throw errors.conflict("Their sign-in has ended. Invite them again.");
    if (login.status !== "invited") return { kind: "ready", userId };
    const phone = login.phone ?? knownPhone;
    if (!phone) throw refusal("phone", MOBILE_NEEDED);
    if (await this.clientUsers.mobileTaken(phone, userId)) throw refusal("phone", MOBILE_TAKEN);
    const reach = { name, email: login.email, phone };
    return { kind: "renew", userId, reach, addsMobile: login.phone === null };
  }

  /** The email and the mobile a new sign-in needs, or every fault with them at once. */
  private async usable(
    email: string | null,
    phone: string | null,
  ): Promise<{ email: string; phone: string }> {
    const faults: ErrorDetail[] = [];
    if (!email) faults.push({ path: "email", message: EMAIL_NEEDED });
    else if (await this.clientUsers.emailTaken(email)) {
      faults.push({ path: "email", message: EMAIL_TAKEN });
    }
    if (!phone) faults.push({ path: "phone", message: MOBILE_NEEDED });
    else if (await this.clientUsers.mobileTaken(phone)) {
      faults.push({ path: "phone", message: MOBILE_TAKEN });
    }
    if (!email || !phone || faults.length > 0) throw errors.validation(faults);
    return { email, phone };
  }

  /** Puts the new sign-in on the person's record with the client, or makes the record. */
  private async keep(
    accountId: string,
    { contact, relation, reach }: Extract<SignInPlan, { kind: "make" }>,
    { userId, actorId }: { readonly userId: string; readonly actorId: string },
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const { name, email, phone } = reach;
    if (contact) {
      const after = { email, phone, userId };
      const before = { email: contact.email, phone: contact.phone, userId: null };
      await this.accounts.updateContact(contact.id, after, actorId, tx);
      return this.record("update", contact.id, { before, after }, tx);
    }
    const data = { accountId, name, relation, email, phone, isDecisionMaker: true, userId };
    const id = await this.accounts.createContact({ ...data, createdBy: actorId }, tx);
    return this.record("create", id, { after: data }, tx);
  }

  private record(
    action: "create" | "update",
    entityId: string,
    change: { before?: Record<string, unknown>; after: Record<string, unknown> },
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    return this.audit.record({ action, entityType: "account_contact", entityId, ...change }, tx);
  }
}

const refusal = (path: string, message: string) => errors.validation([{ path, message }]);

/** The client's own login: the one recorded as such, or the first of their people to have one. */
function mainSignIn({ primaryContactUserId, contacts }: AccountDetailRow): string | null {
  return primaryContactUserId ?? contacts.find(({ userId }) => userId !== null)?.userId ?? null;
}
