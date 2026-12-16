import { Injectable } from "@nestjs/common";
import type { HotelFormPolicy, HotelInfoRequestLinkEmail } from "@ampm/core";

import { AppLogger } from "../../common/logger.service.js";
import { ConfigService } from "../admin/config/config.service.js";
import { NotificationService } from "../admin/notification/notification.service.js";
import {
  HOTEL_FORM_CHANGES_TEMPLATE,
  HOTEL_FORM_CONTACT_CHANGED_TEMPLATE,
  HOTEL_FORM_LINK_TEMPLATE,
  HOTEL_FORM_NAMED_CONTACT_TEMPLATE,
  HOTEL_FORM_REMINDER_TEMPLATE,
  HOTEL_FORM_THANKS_TEMPLATE,
  HOTEL_INFO_REQUEST_ENTITY,
  modeAdmits,
} from "./hotel-form-email-gate.js";
import { HotelInfoRequestJournal, type RequestActor } from "./hotel-info-request-journal.js";
import { expiryForEmail } from "./hotel-info-request-link.js";
import { HotelInfoRequestsRepository, type RequestRow } from "./hotel-info-requests.repository.js";

/**
 * What a link's email carries: the reference, the hotel's name as AMPM knows it (the staff label, else
 * the catalogue's name, else the name staff proposed), the expiry and the link; never text a hotel typed.
 */
export interface LinkEmail {
  readonly requestId: string;
  readonly isTest: boolean;
  readonly recipientEmail: string | null;
  readonly reference: string;
  readonly hotelName: string;
  readonly expiresAt: Date;
  readonly url: string;
  /** The link's generation, so the request is marked emailed only while that link stands. */
  readonly generation: number;
}

/**
 * The hotel's name as a hotel-facing email states it: the staff label, else the catalogue's name, else
 * the name staff proposed, else the reference. Never text a hotel typed.
 */
export function emailHotelName(row: RequestRow): string {
  return row.displayLabel ?? row.hotel?.name ?? row.proposedName ?? row.reference;
}

/** What the "changes requested" notice carries: the reference and the hotel's name, never a link. */
export interface ChangesEmail {
  readonly requestId: string;
  readonly isTest: boolean;
  readonly recipientEmail: string | null;
  readonly reference: string;
  readonly hotelName: string;
}

/**
 * What a reminder carries (Slice 14, D-201): the reference and hotel name, when the current link was sent
 * and until when it works, and its generation (the gate drops the reminder once the link is reissued).
 */
export interface ReminderEmail extends ChangesEmail {
  readonly sentAt: Date;
  readonly expiresAt: Date;
  readonly generation: number;
}

/** A linkless notice to queue: its template, address, render variables and gate reference. */
interface Notice {
  readonly template: string;
  readonly address: string;
  readonly variables: Readonly<Record<string, string>>;
  readonly gateRef?: string;
}

/** The merge's notices (D-198): to the address AMPM entered, a changed contact, or a named one. */
export type MergeNoticeKind = "thanks" | "contact_changed" | "named_contact";

const MERGE_NOTICE_TEMPLATES: Readonly<Record<MergeNoticeKind, string>> = {
  thanks: HOTEL_FORM_THANKS_TEMPLATE,
  contact_changed: HOTEL_FORM_CONTACT_CHANGED_TEMPLATE,
  named_contact: HOTEL_FORM_NAMED_CONTACT_TEMPLATE,
};

/** One merge notice: where it goes, and the reference and hotel name it carries (no typed text). */
export interface MergeNotice extends Omit<ChangesEmail, "recipientEmail"> {
  readonly kind: MergeNoticeKind;
  readonly address: string;
}

/**
 * Emails a request's link to the recipient AMPM entered (D-188 §5): an external email with the hotel
 * form's reply-to when one is set, queued only when staff asked and the form's mode, read past the cache,
 * admits the request. Otherwise the link stands and the answer says why it was not emailed. Only a queued
 * email marks the request emailed, with its `link_emailed` event. It never throws: it runs after the
 * request is committed, and a failure answers `failed` so the link is still answered.
 */
@Injectable()
export class HotelInfoRequestMailer {
  constructor(
    private readonly repo: HotelInfoRequestsRepository,
    private readonly journal: HotelInfoRequestJournal,
    private readonly notifications: NotificationService,
    private readonly config: ConfigService,
    private readonly logger: AppLogger,
  ) {}

  /**
   * @example
   * const email = await mailer.sendLink(linkEmail, body.emailIt, staffActor(principal)); // "queued", …
   */
  async sendLink(
    email: LinkEmail,
    asked: boolean,
    actor: RequestActor,
  ): Promise<HotelInfoRequestLinkEmail> {
    if (!asked) return "not_requested";
    const policy = await this.policyFor(email.requestId);
    if (policy === null) return "failed";
    if (policy.mode === "off") return "mode_off";
    if (!modeAdmits(policy.mode, email.isTest)) return "mode_test_only";
    if (email.recipientEmail === null || !(await this.queue(email, policy.replyTo))) {
      return "failed";
    }
    await this.markEmailed(email, actor);
    return "queued";
  }

  /**
   * Tells the hotel that staff asked for changes (plan §4.6): a notification carrying the reference and
   * the hotel's name only — no link (the hotel reopens through the link already sent) and no text a hotel
   * typed. Queued only while the form's mode admits the request. Best-effort: it never throws, and the
   * move stands whatever it answers.
   */
  async sendChangesRequested(email: ChangesEmail): Promise<HotelInfoRequestLinkEmail> {
    if (email.recipientEmail === null) return "failed";
    const variables = { reference: email.reference, hotelName: email.hotelName };
    const notice = {
      template: HOTEL_FORM_CHANGES_TEMPLATE,
      address: email.recipientEmail,
      variables,
    };
    return this.sendNotice(email, notice);
  }

  /**
   * A reminder (Slice 14, D-201) to the recipient AMPM entered: the reference, the hotel's name, when the
   * link was sent and until when it works, and never the link, which the hotel may have forwarded. Its gate
   * reference is the link's generation, so a reissue before it goes drops it. Best-effort: never throws.
   */
  async sendReminder(email: ReminderEmail): Promise<HotelInfoRequestLinkEmail> {
    if (email.recipientEmail === null) return "failed";
    const variables = {
      reference: email.reference,
      hotelName: email.hotelName,
      sentOn: expiryForEmail(email.sentAt),
      expiresOn: expiryForEmail(email.expiresAt),
    };
    const template = HOTEL_FORM_REMINDER_TEMPLATE;
    const gateRef = String(email.generation);
    return this.sendNotice(email, { template, address: email.recipientEmail, variables, gateRef });
  }

  /**
   * A merge's notice (D-198; plan §4.6, §9.3): the thank-you, a changed contact's notice or a named
   * contact's, carrying the reference and the hotel's name only. Queued only while the form's mode admits
   * the request. Best-effort after the merge committed: it never throws.
   */
  sendMergeNotice(notice: MergeNotice): Promise<HotelInfoRequestLinkEmail> {
    const variables = { reference: notice.reference, hotelName: notice.hotelName };
    const template = MERGE_NOTICE_TEMPLATES[notice.kind];
    return this.sendNotice(notice, { template, address: notice.address, variables });
  }

  /** A linkless notice to a hotel, queued while the form's mode admits its request; never throws. */
  private async sendNotice(
    request: { readonly requestId: string; readonly isTest: boolean },
    notice: Notice,
  ): Promise<HotelInfoRequestLinkEmail> {
    const policy = await this.policyFor(request.requestId);
    if (policy === null) return "failed";
    if (policy.mode === "off") return "mode_off";
    if (!modeAdmits(policy.mode, request.isTest)) return "mode_test_only";
    try {
      await this.notifications.queue({
        recipientType: "external",
        recipientId: request.requestId,
        recipientAddress: notice.address,
        channel: "email",
        eventType: notice.template,
        templateKey: notice.template,
        entityType: HOTEL_INFO_REQUEST_ENTITY,
        entityId: request.requestId,
        variables: notice.variables,
        ...(policy.replyTo ? { replyTo: policy.replyTo } : {}),
        ...(notice.gateRef === undefined ? {} : { gateRef: notice.gateRef }),
      });
      return "queued";
    } catch {
      const { requestId } = request;
      this.logger.warn("hotel_form.notice_not_queued", { requestId, template: notice.template });
      return "failed";
    }
  }

  /**
   * The form's policy, read past the cache; null when it cannot be read. The request and its link are
   * committed by now, so the link is answered and the email is answered as failed.
   */
  private async policyFor(requestId: string): Promise<HotelFormPolicy | null> {
    try {
      return await this.config.getFresh("hotel_form.policy");
    } catch {
      this.logger.warn("hotel_form.link_email_policy_unread", { requestId });
      return null;
    }
  }

  private async queue(email: LinkEmail, replyTo: string | null): Promise<boolean> {
    try {
      await this.notifications.queue({
        recipientType: "external",
        recipientId: email.requestId,
        recipientAddress: email.recipientEmail ?? "",
        channel: "email",
        eventType: HOTEL_FORM_LINK_TEMPLATE,
        templateKey: HOTEL_FORM_LINK_TEMPLATE,
        entityType: HOTEL_INFO_REQUEST_ENTITY,
        entityId: email.requestId,
        variables: {
          reference: email.reference,
          hotelName: email.hotelName,
          expiresOn: expiryForEmail(email.expiresAt),
          link: email.url,
        },
        ...(replyTo ? { replyTo } : {}),
        // The send gate drops the email if the link is reissued before it goes (D-188 §5).
        gateRef: String(email.generation),
      });
      return true;
    } catch {
      // The request and its link stand; staff copy the link or reissue it with the email.
      this.logger.warn("hotel_form.link_email_not_queued", { requestId: email.requestId });
      return false;
    }
  }

  /**
   * The request marked emailed, while the link emailed is still its link, and the event, in one
   * transaction; a link reissued meanwhile is not marked, and gets no event. The email is already queued,
   * so a failure here is logged, not answered.
   */
  private async markEmailed(email: LinkEmail, actor: RequestActor): Promise<void> {
    try {
      await this.repo.transaction(async (tx) => {
        const at = new Date();
        const marked = await this.repo.markEmailed(email.requestId, email.generation, at, tx);
        if (marked === 0) return;
        await this.journal.event(
          {
            requestId: email.requestId,
            eventType: "link_emailed",
            actor,
            at,
            detail: { generation: email.generation },
          },
          tx,
        );
      });
    } catch {
      this.logger.warn("hotel_form.link_email_not_recorded", { requestId: email.requestId });
    }
  }
}
