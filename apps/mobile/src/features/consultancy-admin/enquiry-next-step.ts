import {
  hotelEnquiryStageOf,
  type HotelEnquiryStaffView,
  type HotelEnquiryStage,
} from "@ampm/core";
import type { StepperStep } from "@ampm/ui";

import { statusWords } from "./consultancy-admin.format";

/**
 * The staff pipeline as the enquiry page reads it (pure, so it is tested without rendering): the five
 * steps of its stepper, which one the enquiry is on, and the one thing the team should do next, said
 * from the enquiry's status and its newest proposal. The words are the team's, not the client's.
 */

/** The enquiry page's sections: the enquiry and its proposal, the booking, and what has happened. */
export type EnquiryTab = "enquiry" | "booking" | "activity";

/** The stages the stepper walks; `closed` is an outcome said in the next step, not a step. */
export const PIPELINE_STEPS: ReadonlyArray<StepperStep & { readonly key: HotelEnquiryStage }> = [
  { key: "new", label: "New" },
  { key: "with_hotel", label: "With the hotel" },
  { key: "proposal", label: "Proposal" },
  { key: "client_decision", label: "Client decision" },
  { key: "confirmed", label: "Confirmed" },
];

/** The stage names the queue's filter shows, in pipeline order. */
export const STAGE_LABEL: Record<HotelEnquiryStage, string> = {
  new: "New",
  with_hotel: "With hotel",
  proposal: "Proposal",
  client_decision: "Client decision",
  confirmed: "Confirmed",
  closed: "Closed",
};

/** The stepper's current index: a closed enquiry has walked every step it reached, so all show done. */
export function pipelineIndex(status: HotelEnquiryStaffView["status"]): number {
  const stage = hotelEnquiryStageOf(status);
  if (stage === "closed") return PIPELINE_STEPS.length;
  return PIPELINE_STEPS.findIndex((step) => step.key === stage);
}

export interface NextStep {
  readonly title: string;
  readonly detail: string;
  /** The tab that holds the work; null when there is none left. */
  readonly tab: EnquiryTab | null;
}

type Enquiry = Pick<HotelEnquiryStaffView, "status" | "outcome" | "latestProposal">;

type ProposalStatus = NonNullable<Enquiry["latestProposal"]>["status"];

/** What each standing of the newest version asks of the team; a superseded one asks nothing. */
const PROPOSAL_STEPS: Record<ProposalStatus, ((n: number) => NextStep) | null> = {
  draft: (n) => ({
    title: `Version ${n} is a draft`,
    detail: "Check it, change what needs changing, then send it to the client.",
    tab: "enquiry",
  }),
  revision_requested: (n) => ({
    title: "The client asked for changes",
    detail: `Their comments say what. Revise version ${n} as a new version, change it and send it again.`,
    tab: "enquiry",
  }),
  shared: (n) => ({
    title: "Waiting for the client",
    detail: `Version ${n} is with them to accept, decline or ask for changes.`,
    tab: "enquiry",
  }),
  accepted: (n) => ({
    title: `The client accepted version ${n}`,
    detail:
      "Mark two booking milestones done, Contract signed (with the signed contract attached) and Confirmed booking, then confirm the enquiry.",
    tab: "booking",
  }),
  declined: (n) => ({
    title: `The client declined version ${n}`,
    detail: "Draft a fresh proposal, or close the enquiry if they have moved on.",
    tab: "enquiry",
  }),
  superseded: null,
};

/** What the newest proposal asks of the team, while the enquiry is still open; null if it asks nothing. */
function proposalStep(enquiry: Enquiry): NextStep | null {
  const proposal = enquiry.latestProposal;
  if (proposal === null) return null;
  return PROPOSAL_STEPS[proposal.status]?.(proposal.versionNumber) ?? null;
}

/** The hotel has the enquiry: its answer goes in Activity, where the client can be told of it too. */
const WAITING_FOR_HOTEL: NextStep = {
  title: "Waiting for the hotel",
  detail: "When it answers, add its reply in Activity and tell the client there.",
  tab: "activity",
};

/** Before any proposal: what the stage the enquiry is at asks of the team. */
function stageStep(stage: HotelEnquiryStage): NextStep {
  switch (stage) {
    case "new":
      return {
        title: "A new enquiry",
        detail: "Read what they asked for, contact the hotel and move it to Awaiting hotel.",
        tab: "enquiry",
      };
    case "with_hotel":
      return {
        title: "With the hotel",
        detail: "Add the hotel’s replies in Activity. When it quotes, draft the client’s proposal.",
        tab: "activity",
      };
    default:
      return {
        title: "Draft the client’s proposal",
        detail: "The hotel has quoted: put the offer together and send it to the client.",
        tab: "enquiry",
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
    };
  }
  if (stage === "confirmed")
    return {
      title: "Booking confirmed",
      detail: "Keep the milestones up to date until the event.",
      tab: "booking",
    };
  const asked = enquiry.status === "awaiting_hotel" ? WAITING_FOR_HOTEL : stageStep(stage);
  return proposalStep(enquiry) ?? asked;
}
