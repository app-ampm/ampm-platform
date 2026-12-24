import { isProposalExpired, type HotelEnquiryClientView, type SavedHotelView } from "@ampm/core";

/** The one thing worth doing next, for the home's gold card. */
export type NextStep =
  | {
      readonly kind: "proposal";
      readonly enquiry: HotelEnquiryClientView;
      /** The hotel's name when it is one the client kept. */
      readonly hotelName: string | null;
      /** How many other proposals still need their answer. */
      readonly others: number;
    }
  | { readonly kind: "ask"; readonly hotelIds: readonly string[] }
  | { readonly kind: "save" };

/**
 * Whether a proposal waits for the client to answer it. "Proposal received" is not that yet: the hotel has
 * sent AMPM its price, and AMPM has still to share it.
 */
export const isWaitingOnClient = (enquiry: HotelEnquiryClientView): boolean =>
  enquiry.status === "client_decision" && enquiry.proposalAnswer === null;

/**
 * Whether the client can still answer it, which is what gold asks for: once its last day is over an offer
 * can only be asked for again (D-282).
 */
export const isAnswerDue = (enquiry: HotelEnquiryClientView, now: Date): boolean =>
  isWaitingOnClient(enquiry) && !isProposalExpired(enquiry.answerBy, now);

/** Whether the step is a proposal they can still answer, which comes before anything else on a home. */
export const needsAnswer = (step: NextStep | null, now: Date): boolean =>
  step?.kind === "proposal" && isAnswerDue(step.enquiry, now);

/** Where an offer with no last day stands among those that have one: after them all. */
const NO_LAST_DAY = "9999-12-31";

/**
 * The enquiries with what needs the client's answer first, the soonest day at the top. The others keep the
 * order the API gives them, newest first.
 *
 *   answerFirst(enquiries, new Date())[0] // the proposal to read before any other
 */
export function answerFirst(
  enquiries: readonly HotelEnquiryClientView[],
  now: Date,
): readonly HotelEnquiryClientView[] {
  const due = enquiries.filter((enquiry) => isAnswerDue(enquiry, now));
  const rest = enquiries.filter((enquiry) => !isAnswerDue(enquiry, now));
  due.sort((a, b) => (a.answerBy ?? NO_LAST_DAY).localeCompare(b.answerBy ?? NO_LAST_DAY));
  return [...due, ...rest];
}

/**
 * What the client can do now, the most pressing first: read the proposal they must answer soonest, ask
 * AMPM about the saved hotels nobody has asked yet, or save a hotel to begin with. Null when AMPM or the
 * hotel has the next move. A proposal on a wedding on hold (`isStopped`) waits for AMPM, not for them.
 *
 *   nextStep(saved, enquiries, true, new Date())
 *   // { kind: "proposal", enquiry, hotelName: "Raj Niwas Palace", others: 0 }
 */
export function nextStep(
  saved: readonly SavedHotelView[],
  enquiries: readonly HotelEnquiryClientView[],
  canAsk: boolean,
  now: Date,
  isStopped: (enquiry: HotelEnquiryClientView) => boolean = () => false,
): NextStep | null {
  const open = enquiries.filter((enquiry) => !isStopped(enquiry));
  const waiting = answerFirst(open, now).find(isWaitingOnClient);
  if (waiting) {
    const entry = saved.find(({ hotel }) => hotel.id === waiting.hotelId);
    const due = open.filter((enquiry) => enquiry !== waiting && isAnswerDue(enquiry, now));
    return {
      kind: "proposal",
      enquiry: waiting,
      hotelName: entry?.hotel.name ?? null,
      others: due.length,
    };
  }
  if (saved.length === 0) return { kind: "save" };
  const asked = new Set(enquiries.map((enquiry) => enquiry.hotelId));
  const hotelIds = saved.map(({ hotel }) => hotel.id).filter((id) => !asked.has(id));
  return canAsk && hotelIds.length > 0 ? { kind: "ask", hotelIds } : null;
}
