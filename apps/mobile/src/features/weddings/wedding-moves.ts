import type { WeddingMove } from "@ampm/api-client";
import { indiaDay, type WeddingProjectStaffView, type WeddingProjectStatus } from "@ampm/core";
import { canTransition, type PolicyPrincipal } from "@ampm/policy";

import { stillToSettle } from "./still-to-settle";
import { weddingStatus } from "./weddings.format";

/**
 * What the team can do about where a wedding stands: start planning, move it on or back, hold it, resume it. Closing it and
 * opening it again are the closing page's own (D-427).
 */
export type WeddingVerb = Exclude<WeddingMove["verb"], "close" | "reopen">;

/**
 * The moves open to this person on this wedding, decided as the server does (permission-matrix §7): a
 * Project Manager moves the weddings in their `projectIds`. One on hold can only be resumed, to where it
 * was; a finished one has none. Those of the wedding day are there while it is switched on (D-419).
 *
 * @example
 * openMoves(principal, wedding); // ["start-planning", "hold"] while it is being set up
 */
export function openMoves(
  principal: PolicyPrincipal | null,
  { id, status, hold, dateTo }: Pick<WeddingProjectStaffView, "id" | "status" | "hold" | "dateTo">,
  isDayOn = false,
  today = indiaDay(new Date()),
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
  if (isDayOn) moves.push(...dayMoves(status, may, dateTo <= today));
  if (may("on_hold")) moves.push("hold");
  return moves;
}

/** Ready, live, one step back from each, and closing it from its last day on. */
function dayMoves(
  status: WeddingProjectStatus,
  may: (to: WeddingProjectStatus) => boolean,
  isLastDay: boolean,
): readonly WeddingVerb[] {
  if (status === "pre_production") return may("ready") ? ["mark-ready"] : [];
  if (status === "live") {
    return [
      ...(isLastDay && may("closure") ? (["start-closing"] as const) : []),
      ...(may("ready") ? (["take-back"] as const) : []),
    ];
  }
  if (status !== "ready") return [];
  return [
    ...(may("live") ? (["go-live"] as const) : []),
    ...(may("pre_production") ? (["take-back"] as const) : []),
  ];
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
const FIXED_WORDS: Readonly<
  Record<Exclude<WeddingVerb, "resume" | "start-planning" | "take-back">, MoveWords>
> = {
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
  "mark-ready": {
    title: "Is this wedding ready?",
    description:
      "It is once every confirmed function is: nothing its checks ask for is open. The team is told; the family isn’t.",
    confirm: "It’s ready",
    done: "The wedding is ready",
  },
  "go-live": {
    title: "Has this wedding begun?",
    description:
      "It also goes live by itself with the first function you set live. The team is told; the family isn’t.",
    confirm: "Go live",
    done: "The wedding is live",
  },
  "start-closing": {
    title: "Is this wedding over?",
    description:
      "It is once every function is. The team is told that what is left is to settle everything and close it; the family isn’t.",
    confirm: "Start closing",
    done: "What is left is to close it",
  },
};

/** One step back, said by where the wedding stands. */
function backWords(status: WeddingProjectStatus): MoveWords {
  const isLive = status === "live";
  return {
    title: isLive ? "Isn’t it live after all?" : "Isn’t it ready after all?",
    description: `It goes back to “${weddingStatus(isLive ? "ready" : "pre_production").label}”, and the team is told.`,
    confirm: "Take it back",
    done: isLive ? "The wedding is ready, not live" : "The wedding is getting ready again",
  };
}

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
  if (verb === "take-back") return backWords(wedding.status);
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
