import { indiaDate, type HotelEnquiryClientView } from "@ampm/core";

import { othersTurn } from "@/features/approvals/approvals.format";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useWaitingApprovalOf } from "@/features/approvals/use-waiting-approval-of";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";

import { isSettled } from "../consultancy/enquiry.format";
import { useIsReadOnly } from "../consultancy/use-is-read-only";
import { isAnswerDue } from "./next-step";
import {
  answerDue,
  dueWords,
  PROPOSAL_TO_READ,
  savedStatus,
  type SavedStatus,
} from "./saved-status.format";

export interface EnquiryStatus {
  /** Where it stands, as `savedStatus` says it, or that its wedding is on hold. */
  readonly statusOf: (enquiry: HotelEnquiryClientView | undefined, now: Date) => SavedStatus;
  /** Whether it needs their answer and can have it, which is what gold asks for. */
  readonly isDue: (enquiry: HotelEnquiryClientView, now: Date) => boolean;
  /** "Needs your answer by 5 January" while it is due; null when it is not. */
  readonly dueLine: (enquiry: HotelEnquiryClientView, now: Date) => string | null;
  /** The same for the end of a row: "By 5 January". */
  readonly dueWords: (enquiry: HotelEnquiryClientView, now: Date) => string | null;
}

/**
 * What waits on an enquiry, for a wedding's family: whose turn it is when it isn't the reader's, and the
 * enquiry with the day AMPM asked for an answer by, which comes before the offer's own last day.
 */
function useAsked() {
  const waitingOn = useWaitingApprovalOf();
  const readerId = useReaderId();
  return (enquiry: HotelEnquiryClientView, now: Date) => {
    const approval = isAnswerDue(enquiry, now) ? waitingOn(enquiry.id) : undefined;
    if (!approval) return { turn: null, asked: enquiry };
    const { answerBy } = approval;
    const isPast = answerBy < indiaDate(now).toISOString().slice(0, 10);
    return {
      turn: othersTurn(approval, readerId),
      asked: isPast ? enquiry : { ...enquiry, answerBy },
    };
  };
}

/**
 * Where the client's enquiries stand, their weddings' standing with them (D-307): one on a wedding on hold
 * says that, and asks for no answer until AMPM starts again; one that somebody else of the family decides, or
 * that they have said yes to already, says whose turn it is (D-318). Once their plan has ended, a proposal
 * that waited for their answer is there to read (D-310). A settled one stays settled.
 *
 *   const { statusOf, isDue } = useEnquiryStatus();
 *   statusOf(enquiry, new Date()).line // "Your wedding is on hold."
 */
export function useEnquiryStatus(): EnquiryStatus {
  const stopOf = useWeddingStops();
  const askedOf = useAsked();
  const isReadOnly = useIsReadOnly();
  const isDue: EnquiryStatus["isDue"] = (enquiry, now) =>
    !isReadOnly &&
    isAnswerDue(enquiry, now) &&
    stopOf(enquiry.projectId) === null &&
    askedOf(enquiry, now).turn === null;
  return {
    statusOf: (enquiry, now) => {
      if (!enquiry) return savedStatus(enquiry, now);
      const stop = isSettled(enquiry) ? null : stopOf(enquiry.projectId);
      if (stop) return { chip: { label: stop.chip, tone: "neutral" }, line: `${stop.title}.` };
      if (isReadOnly && isAnswerDue(enquiry, now)) return PROPOSAL_TO_READ;
      const { turn, asked } = askedOf(enquiry, now);
      if (!turn) return savedStatus(asked, now);
      return {
        chip: { label: turn.chip, tone: "warning" },
        line: `${turn.title}. ${turn.message}`,
      };
    },
    isDue,
    dueLine: (enquiry, now) =>
      isDue(enquiry, now) ? answerDue(askedOf(enquiry, now).asked, now) : null,
    dueWords: (enquiry, now) =>
      isDue(enquiry, now) ? dueWords(askedOf(enquiry, now).asked, now) : null,
  };
}
