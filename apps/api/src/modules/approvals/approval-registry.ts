import { Injectable } from "@nestjs/common";
import type { ApprovalDecision, ApprovalRecordType } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import type { NoticeSubject } from "../admin/notification/notice-sender.js";

/** The family's settled answer, as the record it is about hears of it. */
export interface ApprovalOutcome {
  readonly recordId: string;
  readonly decision: ApprovalDecision;
  /** The words of the answer that settled it; null when there were none. */
  readonly comment: string | null;
  /** Whose answer settled it. */
  readonly approverUserId: string;
  /** Who at AMPM wrote it down for them; null when they answered themselves. */
  readonly recordedBy: string | null;
  /** Who asked for it. */
  readonly requestedByUserId: string;
}

/**
 * One kind of record a family decides on, answered for by the module that owns it: approvals never read the
 * record's table, and know it only through this (architecture §5, D-317).
 */
export interface ApprovalSubject {
  readonly recordType: ApprovalRecordType;
  /** What each record is called, for a list of approvals; one that is gone is left out. */
  titles(recordIds: readonly string[]): Promise<ReadonlyMap<string, string>>;
  /** The screen the team reads this record on. */
  staffSubject(recordId: string): Promise<NoticeSubject>;
  /** The last day the record itself stands, which the day to answer by never passes; null for one that has none. */
  lastDay(recordId: string): Promise<Date | null>;
  /** Refuses (409) an answer the record cannot take now, such as a yes to an offer that has ended. */
  assertAnswerable(recordId: string, decision: ApprovalDecision): Promise<void>;
  /** Writes what the answer does to the record, in the answer's own transaction: both, or neither. */
  settle(outcome: ApprovalOutcome, tx: Prisma.TransactionClient): Promise<void>;
  /** Once it is saved: tells whoever acts on the record next. It never throws. */
  announce(outcome: ApprovalOutcome): Promise<void>;
}

/** What names an approval's record. */
interface RecordRef {
  readonly recordType: ApprovalRecordType;
  readonly recordId: string;
}

/**
 * The kinds of record in use. Each owning module adds its own as it starts, so approvals sit below them all
 * and import none.
 *
 * @example
 * onModuleInit() { this.registry.register(this); }
 */
@Injectable()
export class ApprovalRegistry {
  private readonly subjects = new Map<ApprovalRecordType, ApprovalSubject>();

  register(subject: ApprovalSubject): void {
    this.subjects.set(subject.recordType, subject);
  }

  of(recordType: ApprovalRecordType): ApprovalSubject {
    const subject = this.subjects.get(recordType);
    if (!subject) throw new Error(`No module answers for approvals of ${recordType}`);
    return subject;
  }

  /** What each of these approvals' records is called, by the record's id. */
  async titles(rows: readonly RecordRef[]): Promise<ReadonlyMap<string, string>> {
    const types = [...new Set(rows.map(({ recordType }) => recordType))];
    const named = await Promise.all(
      types.map((type) =>
        this.of(type).titles(
          rows.filter(({ recordType }) => recordType === type).map(({ recordId }) => recordId),
        ),
      ),
    );
    return new Map(named.flatMap((titles) => [...titles]));
  }
}
