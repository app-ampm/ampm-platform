import { Injectable } from "@nestjs/common";

import { WeddingApprovers } from "../../../policy/wedding-approvers.js";
import { NoticeSender } from "../../admin/notification/notice-sender.js";
import { StaffAlertRecipients } from "../../admin/notification/staff-alert-recipients.js";
import { CommentsRepository } from "../../comments/comments.repository.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import type { VendorOptionRow } from "./vendor-options.repository.js";

const FAILURE = "vendors.notice_failed";

/** The conversation about a vendor belongs to the option: one for each vendor, whatever the price does. */
export const conversationOf = (optionId: string) =>
  ({ entityType: "vendor_assignment", entityId: optionId }) as const;

const weddingOf = (projectId: string) => ({ entityType: "wedding_project", entityId: projectId });

/**
 * What the team and the family hear of a wedding's vendors (user flow 4, D-330, D-333), sent after the change
 * commits. No message names a vendor: it opens the page that does.
 */
@Injectable()
export class VendorOptionNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
    private readonly approvers: WeddingApprovers,
    private readonly comments: CommentsRepository,
    private readonly staff: StaffAlertRecipients,
  ) {}

  /** AMPM sent the family vendors to choose from: one message to each who may answer, however many were sent. */
  async sent(projectId: string): Promise<void> {
    const who = () => this.approversOn(projectId);
    await this.sender.tell(who, "vendor.sent", weddingOf(projectId), FAILURE);
  }

  /** AMPM reminds these people of the vendors they have still to choose from, in one message. */
  async reminded(projectId: string, userIds: readonly string[]): Promise<void> {
    await this.sender.tell(async () => userIds, "vendor.reminder", weddingOf(projectId), FAILURE);
  }

  /**
   * The family wrote about a vendor: whoever runs the wedding hears, with those of its team who offered or sent that
   * vendor, and those who wrote about it before.
   */
  async familyWrote({ id, projectId, createdBy, presentedBy }: VendorOptionRow): Promise<void> {
    const who = async () => {
      const [seats, authors] = await Promise.all([
        this.records.teamsOf([projectId]),
        this.comments.authors(conversationOf(id)),
      ]);
      const inIt = new Set([createdBy, presentedBy, ...authors]);
      const heard = seats.filter((seat) => seat.isLead || inIt.has(seat.id));
      return [...new Set(heard.map((seat) => seat.id))];
    };
    await this.sender.tell(who, "vendor.written", weddingOf(projectId), FAILURE);
  }

  /** AMPM wrote about a vendor: those who may answer hear, and anyone else of the family who wrote about it. */
  async teamWrote({ id, projectId }: VendorOptionRow): Promise<void> {
    const who = async () => {
      const [family, approvers, authors] = await Promise.all([
        this.records.familyOf(projectId),
        this.approversOn(projectId),
        this.comments.authors(conversationOf(id)),
      ]);
      const inIt = new Set([...approvers, ...authors]);
      return family.map((person) => person.id).filter((userId) => inIt.has(userId));
    };
    await this.sender.tell(who, "vendor.message", conversationOf(id), FAILURE);
  }

  /** A vendor's contract is signed (user flow 4): Finance and whoever runs the wedding hear, except who signed it. */
  async contractSigned(projectId: string, actorId: string): Promise<void> {
    const who = async () => {
      const [finance, seats] = await Promise.all([
        this.staff.ids(["FA"]),
        this.records.teamsOf([projectId]),
      ]);
      const leads = seats.filter(({ isLead }) => isLead).map(({ id }) => id);
      return [...new Set([...finance, ...leads])].filter((id) => id !== actorId);
    };
    await this.sender.tell(who, "vendor.contract_signed", weddingOf(projectId), FAILURE);
  }

  /** Those of the wedding's family who may answer and sign in already. */
  private async approversOn(projectId: string): Promise<string[]> {
    const people = await this.approvers.of([projectId]);
    return people.filter(({ isActive }) => isActive).map(({ userId }) => userId);
  }

  /**
   * The family said something of a vendor or several, or of a price: whoever offered it, sent it or asked about it, and whoever
   * runs the wedding hear, except the one who wrote the answer down.
   */
  async answered(
    rows: readonly VendorOptionRow[],
    recordedBy: string | null,
    askedBy: string | null = null,
  ): Promise<void> {
    const [first] = rows;
    if (!first) return;
    const { projectId } = first;
    const who = async () => {
      const seats = await this.records.teamsOf([projectId]);
      const leads = seats.filter(({ isLead }) => isLead).map(({ id }) => id);
      const offered = rows.flatMap(({ createdBy, presentedBy }) => [createdBy, presentedBy]);
      const people = new Set([...offered, askedBy, ...leads]);
      return [...people].filter((id) => id !== null && id !== recordedBy).map(String);
    };
    await this.sender.tell(who, "vendor.answered", weddingOf(projectId), FAILURE);
  }
}
