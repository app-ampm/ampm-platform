import { Injectable } from "@nestjs/common";
import { errors, type ConversationCreate, type ConversationTopic } from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { WeddingAbout } from "../projects/wedding-about.service.js";
import { ChatRepository } from "./chat.repository.js";

/** What a new conversation is about, as stored. */
export interface ConversationAbout {
  /** The wedding, which brings in the team that works on it; null when there is none, or no telling which. */
  readonly projectId: string | null;
  readonly topic: ConversationTopic;
  readonly hotelId: string | null;
  readonly hotelEnquiryId: string | null;
}

/**
 * What a new conversation is about (D-220): a hotel enquiry of the same account (its hotel kept for
 * context), a listed hotel, a destination the client wants help choosing a hotel in (CP-07 "help me
 * choose", W5 slice 5c, D-227), or nothing in particular. Any of the first three makes it a hotel
 * conversation, which the Hotel team handles; an enquiry of another account is the 404 of a missing one.
 * The destination itself is not stored: the client's first message names it.
 *
 * And which wedding (slice 1h, D-315): the enquiry's own when it has one, else the one the writer names,
 * else the family's only one. A client asks about a wedding of theirs, staff about one of the account's. One the
 * family no longer reads is left out (D-448), as they would not find the conversation again.
 */
@Injectable()
export class ChatSubjects {
  constructor(
    private readonly chat: ChatRepository,
    private readonly weddings: WeddingAbout,
  ) {}

  async about(
    principal: Principal,
    accountId: string,
    request: ConversationCreate,
  ): Promise<ConversationAbout> {
    const { projectId: enquirys, ...subject } = await this.subject(accountId, request);
    if (enquirys) {
      const isRead = await this.isRead(principal, enquirys);
      return { ...subject, projectId: isRead ? enquirys : null };
    }
    const named = request.projectId;
    const projectId = await (principal.type === "client"
      ? this.weddings.forFamily(principal, named)
      : this.weddings.forAccount(accountId, named));
    return { ...subject, projectId };
  }

  private async isRead(principal: Principal, projectId: string): Promise<boolean> {
    if (principal.type !== "client") return !(await this.weddings.isReadToTheEnd(projectId));
    return (await this.weddings.readBy(principal.userId)).includes(projectId);
  }

  private async subject(
    accountId: string,
    request: ConversationCreate,
  ): Promise<Omit<ConversationAbout, "projectId"> & { readonly projectId?: string | null }> {
    if (request.hotelEnquiryId) {
      const enquiry = await this.chat.enquiryAccount(request.hotelEnquiryId);
      if (!enquiry || enquiry.accountId !== accountId) throw errors.notFound("No such enquiry");
      const { hotelId, projectId } = enquiry;
      return { topic: "hotel", hotelId, hotelEnquiryId: request.hotelEnquiryId, projectId };
    }
    if (request.hotelId) {
      if (!(await this.chat.hotelExists(request.hotelId))) throw errors.notFound("No such hotel");
      return { topic: "hotel", hotelId: request.hotelId, hotelEnquiryId: null };
    }
    if (request.destinationId) {
      if (!(await this.chat.destinationExists(request.destinationId))) {
        throw errors.notFound("No such destination");
      }
      return { topic: "hotel", hotelId: null, hotelEnquiryId: null };
    }
    return { topic: "general", hotelId: null, hotelEnquiryId: null };
  }
}
