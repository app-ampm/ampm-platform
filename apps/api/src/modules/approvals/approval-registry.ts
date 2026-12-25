import { Injectable } from "@nestjs/common";
import type { ApprovalDecision, ApprovalRecordType, ClientAmount } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import type { NoticeSubject } from "../admin/notification/notice-sender.js";
import type { LateWords } from "./approval-days.js";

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

/** A record as an approval shows it. */
export interface ApprovalRecord {
  /** What it is called: the hotel, for a hotel's proposal. */
  readonly title: string;
  /** The hotel it is about and where that is; null for a record that is about none. */
  readonly hotel: { readonly id: string; readonly place: string } | null;
  /** A picture a client may see, as a short-lived link; null when it has none. */
  readonly pictureUrl: string | null;
  /** What a yes agrees to pay, for a line of the budget; null for a record that says its own price. */
  readonly amount: ClientAmount | null;
  /** What it is worked on through: the enquiry, for a hotel's proposal. */
  readonly opens: NoticeSubject;
}

/**
 * One kind of record a family decides on, answered for by the module that owns it: approvals never read the
 * record's table, and know it only through this (architecture §5, D-317).
 */
export interface ApprovalSubject {
  readonly recordType: ApprovalRecordType;
  /** What each record is called and looks like, for a list of approvals; one that is gone is left out. */
  describe(recordIds: readonly string[]): Promise<ReadonlyMap<string, ApprovalRecord>>;
  /** The last day the record itself stands, which the day to answer by never passes; null for one that has none. */
  lastDay(recordId: string): Promise<Date | null>;
  /** What is said of a day after it; an offer's own words when left out. */
  readonly late?: LateWords;
  /** Refuses (409) an answer the record cannot take now, such as a yes to an offer that has ended. */
  assertAnswerable(recordId: string, decision: ApprovalDecision): Promise<void>;
  /**
   * Holds what the answer will change, before the approval itself is held, for a kind of record whose answer ends
   * other questions too: of two answers given at once, one then waits for the other.
   */
  prepare?(recordId: string, tx: Prisma.TransactionClient): Promise<void>;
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
 * This approval's record, among those `ApprovalRegistry.describe` found. One that is gone keeps its place in
 * the list with no name, and opens itself.
 */
export function recordOf(
  { recordType, recordId }: RecordRef,
  records: ReadonlyMap<string, ApprovalRecord>,
): ApprovalRecord {
  const opens = { entityType: recordType, entityId: recordId };
  return records.get(recordId) ?? { title: "", hotel: null, pictureUrl: null, amount: null, opens };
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

  /** What each of these approvals' records is called and looks like, by the record's id. */
  async describe(rows: readonly RecordRef[]): Promise<ReadonlyMap<string, ApprovalRecord>> {
    const types = [...new Set(rows.map(({ recordType }) => recordType))];
    const described = await Promise.all(
      types.map((type) =>
        this.of(type).describe(
          rows.filter(({ recordType }) => recordType === type).map(({ recordId }) => recordId),
        ),
      ),
    );
    return new Map(described.flatMap((records) => [...records]));
  }
}
