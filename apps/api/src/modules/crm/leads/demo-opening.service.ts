import { Injectable } from "@nestjs/common";
import type { ContactProof } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import { AddressHolders } from "../../../identity/address-holders.service.js";
import {
  type ProvedAddress,
  SelfOpenedDemos,
} from "../../../identity/self-opened-demos.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import {
  DemoAccountsRepository,
  type DemoAddresses,
} from "../accounts/demo-accounts.repository.js";
import { chooseDemo } from "./demo-choice.js";
import { DemoOpener } from "./demo-opener.js";
import { LeadMerger } from "./lead-merger.js";
import type { LeadRow } from "./lead-row.js";
import { isTerminalLead } from "./lead-status.js";
import { LeadsRepository } from "./leads.repository.js";

/** What became of a request whose code came back right. */
export interface Opening {
  readonly outcome: "open" | "client" | "ended";
  /** The lead it is now followed on. */
  readonly leadId: string;
  /** The demo's login, or the client's. */
  readonly userId: string;
  /** Where to write how to come back to a new demo: the email that was proved, never one that may be a stranger's. */
  readonly welcomeTo: string | null;
  /** Somebody else's address was on their demo and went (`SelfOpenedDemos`): the sessions it had are to end. */
  readonly isSettled: boolean;
}

const PROVED = {
  mobile: "They confirmed their mobile with a code",
  email: "They confirmed their email with a code",
  either: "They confirmed their mobile or email with a code",
} as const satisfies Record<ContactProof, string>;

/** Which of their addresses the code came back from; with both, one of them. */
export const proofOf = ({ phone, email }: DemoAddresses): ContactProof => {
  if (phone && email) return "either";
  return phone ? "mobile" : "email";
};

/** The address a code proves that went to one alone; null when it went to two. */
const provedBy = ({ phone, email }: DemoAddresses): ProvedAddress | null => {
  if (phone) return email ? null : { phone };
  return email ? { email } : null;
};

/** What they wrote on a second form, kept on the lead they are already followed on. */
function askedAgain({ requirements }: LeadRow): string {
  const said = requirements ? `\nThey wrote: ${requirements}` : "";
  return `Asked for the demo again on the website and is back in it.${said}`;
}

/**
 * Opens the demo of whoever typed the right code, in the caller's transaction (D-442). Usually a new one on their lead. Who
 * has a demo already goes back into it and isn't a second lead; a client is told to sign in; and a demo AMPM ended stays
 * ended until Sales opens it again. The proof is written on the lead they are followed on, whichever it is.
 *
 * `sentTo` is where the code really went, which may be one of the two addresses they gave: only that is proved, and only
 * that ever signs in to the demo. The other one stays on the lead for Sales.
 */
@Injectable()
export class DemoOpening {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly demoAccounts: DemoAccountsRepository,
    private readonly holders: AddressHolders,
    private readonly opener: DemoOpener,
    private readonly merger: LeadMerger,
    private readonly selfOpened: SelfOpenedDemos,
    private readonly audit: AuditService,
  ) {}

  async open(
    lead: LeadRow,
    sentTo: DemoAddresses,
    now: Date,
    tx: Prisma.TransactionClient,
  ): Promise<Opening> {
    await this.holders.lock([sentTo.phone, sentTo.email], tx);
    const own = await this.demoAccounts.findForLead(lead.id, tx);
    if (own) {
      await this.confirm(lead, sentTo, own.demoUserId, now, tx);
      if (own.status === "closed") return this.ended(lead, own.demoUserId, tx);
      return this.intoTheirs(lead.id, own.demoUserId, sentTo, tx);
    }
    const choice = chooseDemo(sentTo, {
      phone: sentTo.phone ? await this.holders.byPhone(sentTo.phone, tx) : null,
      email: sentTo.email ? await this.holders.byEmail(sentTo.email, tx) : null,
    });
    if (choice.kind === "client") {
      await this.confirm(lead, sentTo, choice.userId, now, tx);
      const note = "A client of AMPM asked for the demo on the website and was told to sign in";
      await this.opener.note(lead.id, choice.userId, note, tx);
      return this.outcome("client", lead.id, choice.userId);
    }
    if (choice.kind === "new") return this.openNew(lead, sentTo, choice.addresses, now, tx);
    const theirs = await this.demoAccounts.findOpenForDemoUser(choice.demoUserId, tx);
    if (!theirs) return this.openNew(lead, sentTo, { phone: null, email: null }, now, tx);
    return this.goBackIn(lead, choice.demoUserId, theirs, sentTo, now, tx);
  }

  /** The leads of the same form sent twice, still as the website left them, become the one that got in. */
  async absorb(leadIds: readonly string[], into: Opening, tx: Prisma.TransactionClient) {
    for (const id of leadIds.filter((one) => one !== into.leadId)) {
      const lead = await this.leads.findById(id, tx);
      const isUntouched = lead?.status === "new" && lead.ownerUserId === null;
      if (isUntouched) await this.merger.merge(lead, into.leadId, into.userId, tx);
    }
  }

  private outcome(outcome: Opening["outcome"], leadId: string, userId: string): Opening {
    return { outcome, leadId, userId, welcomeTo: null, isSettled: false };
  }

  private async openNew(
    lead: LeadRow,
    sentTo: DemoAddresses,
    free: DemoAddresses,
    now: Date,
    tx: Prisma.TransactionClient,
  ): Promise<Opening> {
    const endedUserId = await this.demoAccounts.findEndedFor(sentTo, tx);
    if (endedUserId) {
      await this.confirm(lead, sentTo, endedUserId, now, tx);
      return this.ended(lead, endedUserId, tx);
    }
    const plan = {
      lead,
      addresses: await this.withoutEnded(free, tx),
      existing: null,
      staffId: null,
      summary: `Opened the demo from the website. ${PROVED[proofOf(sentTo)]}.`,
    };
    const demoUserId = await this.opener.open(plan, tx);
    await this.confirm(lead, sentTo, demoUserId, now, tx);
    const welcomeTo = provedBy(sentTo) ? plan.addresses.email : null;
    return { ...this.outcome("open", lead.id, demoUserId), welcomeTo };
  }

  /** An address of a demo AMPM ended doesn't sign in to the next one either; nobody who proved the other hears why. */
  private async withoutEnded(
    { phone, email }: DemoAddresses,
    tx: Prisma.TransactionClient,
  ): Promise<DemoAddresses> {
    const isEnded = async (address: DemoAddresses) =>
      (await this.demoAccounts.findEndedFor(address, tx)) !== null;
    return {
      phone: (await isEnded({ phone, email: null })) ? null : phone,
      email: (await isEnded({ phone: null, email })) ? null : email,
    };
  }

  /** Back into the demo they have: followed on its lead, or, when that one came to nothing, on this one. */
  private async goBackIn(
    lead: LeadRow,
    demoUserId: string,
    account: { readonly id: string; readonly leadId: string },
    sentTo: DemoAddresses,
    now: Date,
    tx: Prisma.TransactionClient,
  ): Promise<Opening> {
    const theirs = await this.leads.findById(account.leadId, tx);
    if (theirs && !isTerminalLead(theirs.status)) {
      await this.confirm(theirs, sentTo, demoUserId, now, tx);
      await this.merger.merge(lead, theirs.id, demoUserId, tx);
      await this.opener.note(theirs.id, demoUserId, askedAgain(lead), tx);
      return this.intoTheirs(theirs.id, demoUserId, sentTo, tx);
    }
    await this.confirm(lead, sentTo, demoUserId, now, tx);
    await this.demoAccounts.moveToLead(account.id, lead.id, demoUserId, tx);
    await this.opener.moveLead(lead, null, demoUserId, tx);
    const note = "Came back to the demo they had before, from the website";
    await this.opener.note(lead.id, demoUserId, note, tx);
    return this.intoTheirs(lead.id, demoUserId, sentTo, tx);
  }

  /** A demo that was there before: an address proved alone keeps it, and the other one goes. */
  private async intoTheirs(
    leadId: string,
    demoUserId: string,
    sentTo: DemoAddresses,
    tx: Prisma.TransactionClient,
  ): Promise<Opening> {
    const proved = provedBy(sentTo);
    const isSettled = proved ? await this.selfOpened.keepOnly(demoUserId, proved, tx) : false;
    return { ...this.outcome("open", leadId, demoUserId), isSettled };
  }

  private async ended(
    lead: LeadRow,
    demoUserId: string,
    tx: Prisma.TransactionClient,
  ): Promise<Opening> {
    const note =
      "Asked on the website for the demo that AMPM closed. It stays closed until you open it again";
    await this.opener.note(lead.id, demoUserId, note, tx);
    return this.outcome("ended", lead.id, demoUserId);
  }

  /** On the lead they are followed on; not when Sales has written another address there than the code went to. */
  private async confirm(
    lead: LeadRow,
    { phone, email }: DemoAddresses,
    userId: string,
    contactConfirmedAt: Date,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if ((phone && phone !== lead.phone) || (email && email !== lead.email)) return;
    const contactConfirmedBy = proofOf({ phone, email });
    await this.leads.update(lead.id, { contactConfirmedAt, contactConfirmedBy }, userId, tx);
    await this.audit.record(
      {
        action: "update",
        entityType: "lead",
        entityId: lead.id,
        before: { contactConfirmedBy: lead.contactConfirmedBy },
        after: { contactConfirmedBy },
        maskImages: false,
      },
      tx,
    );
  }
}
