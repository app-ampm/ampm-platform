import type { FunctionStatus, WeddingFunction } from "@ampm/core";
import { canTransition, type PolicyPrincipal } from "@ampm/policy";

/** What can be done about where a function stands: confirm it, cancel it, or take it off as a mistake. */
export type FunctionVerb = "confirm" | "cancel" | "remove";

interface OnWedding {
  readonly projectId: string;
  readonly status: FunctionStatus;
  /** Whether they may take one off; only one still planned goes. */
  readonly canRemove: boolean;
}

/**
 * The moves open to this person on this function, decided as the server does (permission-matrix §7): its
 * wedding's Project Manager confirms it, and they or a Super Admin cancel it.
 *
 * @example
 * openFunctionMoves(principal, { projectId, status: "planned", canRemove: true }); // all three, for its PM
 */
export function openFunctionMoves(
  principal: PolicyPrincipal | null,
  { projectId, status, canRemove }: OnWedding,
): readonly FunctionVerb[] {
  if (!principal) return [];
  const may = (to: FunctionStatus): boolean =>
    canTransition(principal, "function", status, to, { projectId }) !== null;
  const moves: FunctionVerb[] = [];
  if (may("confirmed")) moves.push("confirm");
  if (may("cancelled")) moves.push("cancel");
  if (canRemove && status === "planned") moves.push("remove");
  return moves;
}

export interface FunctionMoveWords {
  readonly title: string;
  readonly description: string;
  readonly confirm: string;
  /** The toast once it is done. */
  readonly done: string;
  readonly isDestructive: boolean;
}

/** What is asked before each move, and said after it. */
export function functionMoveWords(
  verb: FunctionVerb,
  { name }: Pick<WeddingFunction, "name">,
): FunctionMoveWords {
  if (verb === "confirm") {
    return {
      title: `Confirm ${name}?`,
      description: "It is going ahead as it is written here. You can still change it afterwards.",
      confirm: "Confirm it",
      done: `${name} is confirmed`,
      isDestructive: false,
    };
  }
  if (verb === "cancel") {
    return {
      title: `Cancel ${name}?`,
      description:
        "This can’t be undone. Its details and its programme stay as they are, marked as cancelled, and the family still sees it that way.",
      confirm: "Cancel the function",
      done: `${name} is cancelled`,
      isDestructive: true,
    };
  }
  return {
    title: `Take ${name} off the wedding?`,
    description:
      "For one added by mistake: it goes, with its programme. To keep a record of it, cancel it instead.",
    confirm: "Take it off",
    done: `${name} is off this wedding`,
    isDestructive: true,
  };
}
