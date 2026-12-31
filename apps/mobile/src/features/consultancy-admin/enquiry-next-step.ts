import {
  hotelEnquiryStageOf,
  type HotelEnquiryStaffView,
  type HotelEnquiryStage,
} from "@ampm/core";
import type { StepperStep } from "@ampm/ui";

import { statusWords } from "./consultancy-admin.format";

/**
 * The staff pipeline as the enquiry page reads it (pure, so it is tested without rendering): the five
 * steps of its bar, which one the enquiry is on, and the one thing the team should do next, said
 * from the enquiry's status and its newest proposal. The words are the team's, not the client's.
 */

/** The page's two parts: the request with what has been said and its proposal, and the booking. */
export type EnquiryTab = "enquiry" | "booking";

/** The stages the bar walks; `closed` is an outcome said in the next step, not a step. */
export const PIPELINE_STEPS: ReadonlyArray<StepperStep & { readonly key: HotelEnquiryStage }> = [
  { key: "new", label: "New" },
  { key: "with_hotel", label: "With the hotel" },
  { key: "proposal", label: "Proposal" },
  { key: "client_decision", label: "Client decision" },
  { key: "confirmed", label: "Confirmed" },
];

/** The stage names over the queue's columns and on its chips, in pipeline order. */
export const STAGE_LABEL: Record<HotelEnquiryStage, string> = {
  new: "New",
  with_hotel: "With the hotel",
  proposal: "Proposal",
  client_decision: "Client decision",
  confirmed: "Confirmed",
  closed: "Closed",
};

/** The bar's current index: a closed enquiry has walked every step it reached, so all show done. */
export function pipelineIndex(status: HotelEnquiryStaffView["status"]): number {
  const stage = hotelEnquiryStageOf(status);
  if (stage === "closed") return PIPELINE_STEPS.length;
  return PIPELINE_STEPS.findIndex((step) => step.key === stage);
}

export interface NextStep {
  readonly title: string;
  readonly detail: string;
  /** The part that holds the work; null when there is none left. */
  readonly tab: EnquiryTab | null;
  /** Whether AMPM acts now: false while the hotel or the client does, and once nothing is left but to keep it. */
  readonly isOurs: boolean;
}

type Enquiry = Pick<HotelEnquiryStaffView, "status" | "outcome" | "latestProposal">;

type ProposalStatus = NonNullable<Enquiry["latestProposal"]>["status"];

/** What each standing of the newest version asks of the team; a superseded one asks nothing. */
const PROPOSAL_STEPS: Record<ProposalStatus, ((n: number) => NextStep) | null> = {
  draft: (n) => ({
    title: `Version ${n} is a draft`,
    detail: "Check it, change what needs changing, then send it to the client.",
    tab: "enquiry",
    isOurs: true,
  }),
  revision_requested: (n) => ({
    title: "The client asked for changes",
    detail: `Their comments say what. Revise version ${n} as a new version, change it and send it again.`,
    tab: "enquiry",
    isOurs: true,
  }),
  shared: (n) => ({
    title: "Waiting for the client",
    detail: `Version ${n} is with them to accept, decline or ask for changes.`,
    tab: "enquiry",
    isOurs: false,
  }),
  accepted: (n) => ({
    title: `The client accepted version ${n}`,
    detail:
      "Mark two booking milestones done, Contract signed (with the signed contract attached) and Confirmed booking, then confirm the enquiry.",
    tab: "booking",
    isOurs: true,
  }),
  declined: (n) => ({
    title: `The client declined version ${n}`,
    detail: "Draft a fresh proposal, or close the enquiry if they have moved on.",
    tab: "enquiry",
    isOurs: true,
  }),
  superseded: null,
};

/** What the newest proposal asks of the team, while the enquiry is still open; null if it asks nothing. */
function proposalStep(enquiry: Enquiry): NextStep | null {
  const proposal = enquiry.latestProposal;
  if (proposal === null) return null;
  return PROPOSAL_STEPS[proposal.status]?.(proposal.versionNumber) ?? null;
}

/** The hotel has the enquiry: its answer is written on this page, where the client can be told of it too. */
const WAITING_FOR_HOTEL: NextStep = {
  title: "Waiting for the hotel",
  detail: "When it answers, write what it said on this page, and tell the client with it.",
  tab: "enquiry",
  isOurs: false,
};

/** Before any proposal: what the stage the enquiry is at asks of the team. */
function stageStep({ status }: Pick<Enquiry, "status">): NextStep {
  switch (hotelEnquiryStageOf(status)) {
    case "new":
      return {
        title: "A new enquiry",
        detail: "Read what they asked for, contact the hotel and move it to Awaiting hotel.",
        tab: "enquiry",
        isOurs: true,
      };
    case "with_hotel":
      return {
        title: "With the hotel",
        detail:
          "Write down what it says on this page. When it quotes, draft the client’s proposal.",
        tab: "enquiry",
        // Its answer is there to be passed on; while they talk, or a visit is planned, nothing waits.
        isOurs: status === "response_received",
      };
    default:
      return {
        title: "Draft the client’s proposal",
        detail: "The hotel has quoted: put the offer together and send it to the client.",
        tab: "enquiry",
        isOurs: true,
      };
  }
}

/** The one next step the enquiry page leads with. */
export function nextStep(enquiry: Enquiry): NextStep {
  const stage = hotelEnquiryStageOf(enquiry.status);
  if (stage === "closed") {
    const outcome = enquiry.outcome ? `, ${statusWords(enquiry.outcome).toLowerCase()}` : "";
    return {
      title: `Closed${outcome}`,
      detail: "Nothing more to do. The history stays here for reference.",
      tab: null,
      isOurs: false,
    };
  }
  if (stage === "confirmed")
    return {
      title: "Booking confirmed",
      detail: "Keep the milestones up to date until the event.",
      tab: "booking",
      isOurs: false,
    };
  const asked = enquiry.status === "awaiting_hotel" ? WAITING_FOR_HOTEL : stageStep(enquiry);
  return proposalStep(enquiry) ?? asked;
}

/** Whether the next step is to write the client a proposal: the hotel has quoted, or they said no to the last one. */
export function isProposalToWrite(enquiry: Enquiry): boolean {
  const { latestProposal, status } = enquiry;
  const stage = hotelEnquiryStageOf(status);
  if (stage === "closed" || stage === "confirmed") return false;
  if (latestProposal === null) return stage === "proposal";
  return latestProposal.status === "declined";
}
