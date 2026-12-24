import type { WeddingMove } from "@ampm/api-client";
import type { WeddingProjectStaffView, WeddingProjectStatus } from "@ampm/core";
import { canTransition, type PolicyPrincipal } from "@ampm/policy";

import { stillToSettle } from "./still-to-settle";
import { weddingStatus } from "./weddings.format";

/** What the team can do about where a wedding stands: start planning, move it on, put it on hold, resume it. */
export type WeddingVerb = WeddingMove["verb"];

/**
 * The moves open to this person on this wedding, decided as the server does (permission-matrix §7): a
 * Project Manager moves the weddings in their `projectIds`. One on hold can only be resumed, to where it
 * was; a finished one has none.
 *
 * @example
 * openMoves(principal, wedding); // ["start-planning", "hold"] while it is being set up
 */
export function openMoves(
  principal: PolicyPrincipal | null,
  { id, status, hold }: Pick<WeddingProjectStaffView, "id" | "status" | "hold">,
): readonly WeddingVerb[] {
  if (!principal) return [];
  const previousStatus = hold?.statusBefore;
  const context = { projectId: id, previousStatus };
  const may = (to: WeddingProjectStatus): boolean =>
    canTransition(principal, "wedding_project", status, to, context) !== null;
  if (previousStatus) return may(previousStatus) ? ["resume"] : [];
  const moves: WeddingVerb[] = [];
  if (status === "setup" && may("planning")) moves.push("start-planning");
  if (status === "planning" && may("approvals")) moves.push("start-approvals");
  if (status === "approvals" && may("pre_production")) moves.push("get-ready");
  if (may("on_hold")) moves.push("hold");
  return moves;
}

export interface MoveWords {
  readonly title: string;
  /** What happens, and who is told, before it is done. */
  readonly description: string;
  readonly confirm: string;
  /** The toast once it is done. */
  readonly done: string;
}

/** The moves that read the same for every wedding. */
const FIXED_WORDS: Readonly<Record<"hold" | "start-approvals" | "get-ready", MoveWords>> = {
  hold: {
    title: "Put this wedding on hold?",
    description:
      "The family can still read everything, but can’t change anything until it’s resumed. They’re told it’s on hold, and so is the team.",
    confirm: "Put on hold",
    done: "The wedding is on hold",
  },
  "start-approvals": {
    title: "Start the approvals?",
    description:
      "It says the plan is ready for the family to decide on. The team is told. The family isn’t: each thing you ask them comes on its own.",
    confirm: "Start approvals",
    done: "The wedding is with the client",
  },
  "get-ready": {
    title: "Start getting ready?",
    description:
      "Nothing the family has to decide first is open, so booking and building can begin. The team is told.",
    confirm: "Start getting ready",
    done: "The wedding is getting ready",
  },
};

/** What is asked before each move, and said after it. */
export function moveWords(verb: WeddingVerb, wedding: WeddingProjectStaffView): MoveWords {
  if (verb === "resume") {
    const back = weddingStatus(wedding.hold?.statusBefore ?? wedding.status).label;
    return {
      title: "Resume this wedding?",
      description: `It goes back to “${back}”, and the family can make changes again. They’re told so, and so is the team.`,
      confirm: "Resume",
      done: "The wedding is under way again",
    };
  }
  if (verb !== "start-planning") return FIXED_WORDS[verb];
  const open = stillToSettle(wedding);
  const told = "The team is told that planning has started.";
  return {
    title: "Start planning this wedding?",
    description: open ? `${open.title}, which can be done as you plan. ${told}` : told,
    confirm: "Start planning",
    done: "Planning has started",
  };
}
