import { Injectable } from "@nestjs/common";
import {
  errors,
  isQuietTime,
  renderTemplate,
  type GuestHandMessage,
  type GuestHandOutcome,
  type GuestMessage,
  type GuestMessagePage,
  type GuestMessagesQuery,
  type GuestMessageStatus,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { templateOf } from "../../admin/notification/notification-template.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { GuestAudit } from "../guest-audit.service.js";
import { GuestSettingsRepository } from "../guest-settings.repository.js";
import { GuestLinkMaker } from "../links/guest-link-maker.service.js";
import { GuestBatchesRepository } from "./guest-batches.repository.js";
import { GuestMessageClock } from "./guest-message-clock.js";
import { whatsappOf } from "./guest-message-route.js";
import { carriesLink, messageOf, wordsFor } from "./guest-message-words.js";
import { toMessage } from "./guest-messages.view.js";
import {
  GuestRecipientsRepository,
  type MessageRow,
  type MessageStep,
} from "./guest-recipients.repository.js";

const NOT_BY_HAND = "This message is not one to send by hand";
const LEFT_ALONE = "Guests are left alone from 9 in the evening until 9 in the morning";
const LEFT_LIST = "They are no longer on the list";
const NO_NUMBER = "There is no number for them any more";
const NO_LINK = "Their link was stopped. Make them a new one first.";
const WORDS_CHANGED = "The family no longer stands by these words. Send the new ones instead.";

/** Where a message sent by hand may be when somebody says what came of it. */
const SAID_OF: readonly GuestMessageStatus[] = ["by_hand", "sent", "failed"];

/** A household's message by its wedding: one named under another wedding is not there. */
export interface GuestMessageRef {
  readonly projectId: string;
  readonly messageId: string;
}

/** The household's messages as the team reads them, and those somebody sends from their own WhatsApp (TW-54, D-372). */
@Injectable()
export class GuestHandMessages {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly recipients: GuestRecipientsRepository,
    private readonly batches: GuestBatchesRepository,
    private readonly links: GuestLinkMaker,
    private readonly settings: GuestSettingsRepository,
    private readonly config: ConfigService,
    private readonly audit: GuestAudit,
    private readonly clock: GuestMessageClock,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    projectId: string,
    query: GuestMessagesQuery,
  ): Promise<GuestMessagePage> {
    await this.records.require(principal, access, projectId);
    const { rows, nextCursor } = await this.recipients.list(projectId, query);
    return { items: rows.map(toMessage), nextCursor };
  }

  /** The number and all the words of a message to send by hand. The household's link is in them, so they are asked for one at a time. */
  async words(
    principal: Principal,
    access: Access,
    { projectId, messageId }: GuestMessageRef,
  ): Promise<GuestHandMessage> {
    const { dateTo } = await this.records.require(principal, access, projectId);
    const row = await this.require(projectId, messageId);
    if (row.status !== "by_hand") throw errors.conflict(NOT_BY_HAND);
    if (isQuietTime(this.clock.now())) throw errors.conflict(LEFT_ALONE);
    if (row.household.deletedAt !== null) throw errors.conflict(LEFT_LIST);
    const phone = row.guest && whatsappOf(row.guest);
    if (!phone) throw errors.conflict(NO_NUMBER);
    return { phone, text: await this.textOf(row, dateTo) };
  }

  /** What came of a message sent by hand, as whoever sent it says. */
  async settle(
    principal: Principal,
    access: Access,
    { projectId, messageId }: GuestMessageRef,
    { outcome }: GuestHandOutcome,
  ): Promise<GuestMessage> {
    await this.records.require(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.lock(projectId, tx);
      const row = await this.require(projectId, messageId, tx);
      if (!toMessage(row).isByHand) throw errors.conflict(NOT_BY_HAND);
      const step = this.stepOf(outcome, staffId(principal));
      if (row.status === step.status) return;
      await this.recipients.move({ id: messageId }, SAID_OF, step, tx);
      const of = { entityType: "invitation_recipient", entityId: messageId, projectId } as const;
      await this.audit.record({ action: "update", ...of, after: { status: step.status } }, tx);
    });
    return toMessage(await this.require(projectId, messageId));
  }

  private stepOf(outcome: GuestHandOutcome["outcome"], actorId: string): MessageStep {
    if (outcome === "sent") {
      return { status: "sent", reason: null, sentAt: this.clock.now(), sentBy: actorId };
    }
    const unsent = { sentAt: null, sentBy: null } as const;
    return outcome === "wrong_number"
      ? { status: "failed", reason: "wrong_number", ...unsent }
      : { status: "by_hand", reason: null, ...unsent };
  }

  /** The same words as the email has, with the link that opens for the household now. */
  private async textOf(row: MessageRow, weddingEnds: Date): Promise<string> {
    const { projectId, household } = row;
    const batch = await this.batches.byId(row.batchId);
    if (!batch || batch.version.status !== "approved") throw errors.conflict(WORDS_CHANGED);
    const type = batch.invitation.invitationType;
    const linkId = carriesLink(type)
      ? await this.links.openOf(projectId, household.id, weddingEnds)
      : null;
    if (carriesLink(type) && linkId === null) throw errors.conflict(NO_LINK);
    const { templateKey, variables } = messageOf({
      type,
      language: household.language,
      household: household.name,
      words: wordsFor(batch.version, household.side, batch.othersRead) ?? "",
      wedding: batch.project.name,
      settings: await this.settings.find(projectId),
      link: linkId && this.links.addressOf(linkId),
    });
    const template = templateOf(await this.config.get("notification.templates"), templateKey);
    const { content } = renderTemplate(template ?? {}, "email", variables);
    if (content?.kind !== "email") throw new Error(`No wording for "${templateKey}"`);
    return content.text;
  }

  private async require(...[projectId, id, tx]: Parameters<GuestRecipientsRepository["find"]>) {
    const row = await this.recipients.find(projectId, id, tx);
    if (!row) throw errors.notFound();
    return row;
  }
}
