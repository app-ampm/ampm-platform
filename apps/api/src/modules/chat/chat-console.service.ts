import { Injectable } from "@nestjs/common";
import { errors, type ChatConsoleView, type ConversationContextView } from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { ChatAccess } from "./chat-access.js";
import { ChatContextRepository } from "./chat-context.repository.js";

const day = (date: Date): string => date.toISOString().slice(0, 10);

/**
 * The staff chat console's reads (TW-98, W4 slice 4d, D-223): its configuration, and the client panel
 * beside a thread. Staff only, and only those whose grants reach live chat; anyone else gets the 404
 * of a route that is not there for them.
 */
@Injectable()
export class ChatConsoleService {
  constructor(
    private readonly access: ChatAccess,
    private readonly context: ChatContextRepository,
    private readonly config: ConfigService,
  ) {}

  /** The canned replies and the unassigned wait (configuration `chat.console`). */
  async console(principal: Principal): Promise<ChatConsoleView> {
    if (this.access.side(principal) !== "staff") throw errors.notFound("No such conversation");
    await this.access.reach(principal, "read");
    return this.config.get("chat.console");
  }

  /** The client panel for a conversation the staff member reaches. */
  async conversationContext(principal: Principal, id: string): Promise<ConversationContextView> {
    if (this.access.side(principal) !== "staff") throw errors.notFound("No such conversation");
    const conversation = await this.access.conversation(principal, id, "read");
    const [account, subscription, enquiries] = await Promise.all([
      this.context.account(conversation.accountId),
      this.context.latestSubscription(conversation.accountId),
      this.context.latestEnquiries(conversation.accountId),
    ]);
    if (!account) throw errors.notFound("No such conversation");
    const hotelIds = enquiries.map((enquiry) => enquiry.hotelId);
    if (conversation.hotelId) hotelIds.push(conversation.hotelId);
    const names = await this.context.hotelNames(hotelIds);
    return {
      account,
      subscription: subscription
        ? {
            planName: subscription.plan.name,
            status: subscription.status,
            endsAt: subscription.endsAt?.toISOString() ?? null,
          }
        : null,
      enquiries: enquiries.map((enquiry) => ({
        id: enquiry.id,
        hotelName: names.get(enquiry.hotelId) ?? "Hotel",
        status: enquiry.status,
        dateFrom: day(enquiry.dateFrom),
        dateTo: day(enquiry.dateTo),
      })),
      hotel: conversation.hotelId
        ? { id: conversation.hotelId, name: names.get(conversation.hotelId) ?? "Hotel" }
        : null,
    };
  }
}
