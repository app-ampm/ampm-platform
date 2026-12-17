import { Injectable } from "@nestjs/common";
import { errors, type ConversationCreate, type ConversationTopic } from "@ampm/core";

import { ChatRepository } from "./chat.repository.js";

/** What a new conversation is about, as stored. */
export interface ConversationAbout {
  readonly topic: ConversationTopic;
  readonly hotelId: string | null;
  readonly hotelEnquiryId: string | null;
}

/**
 * What a new conversation is about (D-220): a hotel enquiry of the same account (its hotel kept for
 * context), a listed hotel, or nothing in particular. Either makes it a hotel conversation, which the
 * Hotel team handles; an enquiry of another account is the 404 of a missing one.
 */
@Injectable()
export class ChatSubjects {
  constructor(private readonly chat: ChatRepository) {}

  async about(accountId: string, request: ConversationCreate): Promise<ConversationAbout> {
    if (request.hotelEnquiryId) {
      const enquiry = await this.chat.enquiryAccount(request.hotelEnquiryId);
      if (!enquiry || enquiry.accountId !== accountId) throw errors.notFound("No such enquiry");
      return { topic: "hotel", hotelId: enquiry.hotelId, hotelEnquiryId: request.hotelEnquiryId };
    }
    if (request.hotelId) {
      if (!(await this.chat.hotelExists(request.hotelId))) throw errors.notFound("No such hotel");
      return { topic: "hotel", hotelId: request.hotelId, hotelEnquiryId: null };
    }
    return { topic: "general", hotelId: null, hotelEnquiryId: null };
  }
}
