import { useHotelEnquiry } from "@ampm/api-client";
import type { ClientApproval, HotelProposalClientView } from "@ampm/core";

import {
  answeredBy,
  neededAfterYours,
  othersTurn,
  recordedFor,
  type OthersTurn,
} from "@/features/approvals/approvals.format";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useRecordApproval } from "@/features/approvals/use-record-approval";

import { isExpiredForDecision } from "./proposal.format";

export interface ProposalAnswering {
  /** What the wedding's family was asked about this version; null for one the client answers alone. */
  readonly approval: ClientApproval | null | undefined;
  readonly readerId: string;
  /** Why this reader isn't asked: they said yes already, or don't decide for the wedding. */
  readonly turn: OthersTurn | null;
  /** Whose yes is still needed after this reader's: "Kabir". Null when theirs settles it. */
  readonly stillNeeded: string | null;
  /** Whose answer it was, once there is one: "You", "Kabir". */
  readonly answeredBy: string;
  /** For whom AMPM wrote the answer down, when they gave it outside the app. */
  readonly recordedFor: string | null;
}

/**
 * Who answers a version of a proposal. The client alone, until its enquiry is part of a wedding: then those
 * who approve for the family do (D-317), and the page says who that is and what a yes does.
 *
 *   const { turn, answeredBy } = useProposalAnswering(proposal);
 */
export function useProposalAnswering({
  id: recordId,
  enquiryId,
}: Pick<HotelProposalClientView, "id" | "enquiryId">): ProposalAnswering {
  const enquiry = useHotelEnquiry(enquiryId);
  const readerId = useReaderId();
  // An enquiry that can't be read says nothing of a wedding, and the server still decides.
  const projectId = enquiry.isError ? null : enquiry.data?.projectId;
  const approval = useRecordApproval({ recordType: "hotel_proposal", recordId, projectId });
  if (!approval) {
    return {
      approval,
      readerId,
      turn: null,
      stillNeeded: null,
      answeredBy: "You",
      recordedFor: null,
    };
  }
  return {
    approval,
    readerId,
    turn: othersTurn(approval, readerId),
    stillNeeded: neededAfterYours(approval, readerId),
    answeredBy: answeredBy(approval, readerId) || "You",
    recordedFor: recordedFor(approval, readerId),
  };
}

/**
 * Whether the reader can answer it now: it waits for an answer, within its days, and theirs is wanted. Never before
 * there is a proposal.
 */
export function useCanAnswer(
  proposal: HotelProposalClientView | undefined,
  isReadOnly: boolean,
): boolean {
  const { approval, turn } = useProposalAnswering({
    id: proposal?.id ?? "",
    enquiryId: proposal?.enquiryId ?? "",
  });
  if (!proposal) return false;
  const isOpen = proposal.status === "shared" && !isExpiredForDecision(proposal, new Date());
  return isOpen && !isReadOnly && approval !== undefined && !turn;
}
