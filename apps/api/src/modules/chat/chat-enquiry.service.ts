import { Injectable } from "@nestjs/common";
import {
  errors,
  type ConversationEnquiryRequest,
  type ConversationEnquiryResponse,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import type { Principal } from "../../policy/principal.types.js";
import type { EnquiryRow } from "../consultancy/enquiries.repository.js";
import { EnquiryRaise } from "../consultancy/enquiry-raise.service.js";
import { ChatAccess } from "./chat-access.js";
import { ChatContextRepository } from "./chat-context.repository.js";
import { ChatEvents } from "./chat-events.js";
import { ChatRepository, type ConversationRow, type MessageRow } from "./chat.repository.js";
import { ChatService } from "./chat.service.js";

/**
 * Turn into a request (TW-98, W4 slice 4e, D-225): staff who may change a conversation raise a
 * hotel-assistance enquiry from one of the client's messages, for the client who wrote it. Consultancy
 * decides and submits it (EnquiryRaise: the staff key, the client's entitlement and hotel reach, one open
 * enquiry per hotel); this links the conversation to it, which makes it a hotel conversation, and tells
 * the client in the thread with a note from AMPM. A conversation already about an enquiry is refused.
 */
@Injectable()
export class ChatEnquiryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ChatAccess,
    private readonly chat: ChatRepository,
    private readonly context: ChatContextRepository,
    private readonly reads: ChatService,
    private readonly raise: EnquiryRaise,
    private readonly audit: AuditService,
    private readonly events: ChatEvents,
  ) {}

  async raiseFrom(
    principal: Principal,
    id: string,
    request: ConversationEnquiryRequest,
  ): Promise<ConversationEnquiryResponse> {
    if (principal.type !== "staff") throw errors.notFound("No such conversation");
    const row = await this.access.conversation(principal, id, "update");
    const requesterId = await this.check(row, request);
    const { row: enquiry, existing } = await this.raise.forClient(principal, {
      accountId: row.accountId,
      projectId: row.projectId,
      requesterId,
      request: request.enquiry,
      summary: "Raised from live chat",
      requesterField: "messageId",
      hotelField: "enquiry.hotelId",
      dateField: "enquiry.dateFrom",
    });
    const message = await this.link(principal.userId, row, enquiry, existing);
    const changed = { ...row, topic: "hotel" as const };
    await this.events.changed(row);
    if (row.topic !== changed.topic) await this.events.changed(changed);
    await this.events.messageSent(changed, message);
    return { enquiryId: enquiry.id, existing, conversation: await this.reads.get(principal, id) };
  }

  /** Links the conversation to the enquiry, audits it (and a new enquiry), and posts AMPM's note. */
  private async link(
    actorId: string,
    row: ConversationRow,
    enquiry: Pick<EnquiryRow, "id" | "hotelId" | "projectId">,
    existing: boolean,
  ): Promise<MessageRow> {
    const id = row.id;
    const hotelName = (await this.context.hotelNames([enquiry.hotelId])).get(enquiry.hotelId);
    const note = existing
      ? `This conversation is now linked to your open enquiry about ${hotelName ?? "the hotel"}.`
      : `We have raised this as a hotel enquiry about ${hotelName ?? "the hotel"}; you can follow it under Enquiries.`;
    const link = { topic: "hotel" as const, hotelId: enquiry.hotelId, hotelEnquiryId: enquiry.id };
    return this.prisma.$transaction(async (tx) => {
      await this.chat.update(id, { ...link, updatedBy: actorId }, tx);
      const before = { topic: row.topic, hotelId: row.hotelId, hotelEnquiryId: null };
      await this.audit.record(
        { action: "update", entityType: "conversation", entityId: id, before, after: link },
        tx,
      );
      if (!existing) {
        const after = { accountId: row.accountId, hotelId: enquiry.hotelId, status: "submitted" };
        await this.audit.record(
          {
            action: "create",
            entityType: "hotel_enquiry",
            entityId: enquiry.id,
            projectId: enquiry.projectId ?? undefined,
            after,
          },
          tx,
        );
      }
      const system = { senderType: "system" as const, senderId: null, body: note };
      return this.chat.addMessage(id, system, row.status, tx);
    });
  }

  /** The requester (the message's client sender), once the conversation and hotel allow a link. */
  private async check(row: ConversationRow, request: ConversationEnquiryRequest): Promise<string> {
    if (row.hotelEnquiryId) throw errors.conflict("This conversation is already about an enquiry");
    if (row.hotelId && request.enquiry.hotelId !== row.hotelId) {
      throw errors.validation([
        { path: "enquiry.hotelId", message: "This conversation is about another hotel" },
      ]);
    }
    const requesterId = await this.chat.clientSender(row.id, request.messageId);
    if (!requesterId) {
      throw errors.validation([
        { path: "messageId", message: "Choose a message the client sent in this conversation" },
      ]);
    }
    return requesterId;
  }
}
