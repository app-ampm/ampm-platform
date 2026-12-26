import type { FunctionMove } from "@ampm/api-client";
import {
  isOnItsDay,
  type FunctionChecks,
  type FunctionReadiness,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { canMoveFunction, type PolicyPrincipal } from "@ampm/policy";

/*
 * Going live, being over, and the way back from each, on the Checks page (AC-13.1, D-419). Which of them are open to
 * whom is the server's to say; this answers alike, so nobody is shown a button that refuses them. No fetching.
 */

export type FunctionVerb = FunctionMove["verb"];

/** Where the wedding stands when a function of it may begin. */
const UNDER_WAY: readonly WeddingProjectStaffView["status"][] = ["pre_production", "ready", "live"];

/**
 * The moves of one function open to this person now, the way forward first.
 *
 * @example
 * functionMoves(principal, wedding, sangeet, new Date()); // ["finish", "take-back"] while it is going on
 */
export function functionMoves(
  principal: PolicyPrincipal | null,
  { id: projectId, status }: Pick<WeddingProjectStaffView, "id" | "status">,
  { function: fn, readiness }: Pick<FunctionChecks, "function" | "readiness">,
  now: Date,
): readonly FunctionVerb[] {
  if (!principal || !UNDER_WAY.includes(status)) return [];
  const isItsDay = isOnItsDay(fn, now);
  const may = (from: FunctionReadiness, to: FunctionReadiness): boolean =>
    canMoveFunction(principal, { projectId, from, to, isItsDay });
  if (readiness === "ready") return may("ready", "live") ? ["go-live"] : [];
  if (readiness === "completed") return may("completed", "live") ? ["take-back"] : [];
  if (readiness !== "live") return [];
  return [
    ...(may("live", "completed") ? (["finish"] as const) : []),
    ...(may("live", "ready") ? (["take-back"] as const) : []),
  ];
}

export interface FunctionMoveWords {
  readonly button: string;
  readonly title: string;
  readonly description: string;
  readonly confirm: string;
  /** The toast once it is done. */
  readonly done: string;
}

/** What a move of the function is called, what is asked before it, and what is said after. */
export function functionMoveWords(
  verb: FunctionVerb,
  { function: { name }, readiness }: Pick<FunctionChecks, "function" | "readiness">,
): FunctionMoveWords {
  if (verb === "go-live") {
    return {
      button: "Go live",
      title: `Has the ${name} begun?`,
      description:
        "Its run of show opens for everybody at it, and the wedding goes live with it if it hasn’t yet.",
      confirm: "Go live",
      done: `The ${name} is live`,
    };
  }
  if (verb === "finish") {
    return {
      button: "It’s over",
      title: `Is the ${name} over?`,
      description: "The time is kept for the wedding’s report.",
      confirm: "It’s over",
      done: `The ${name} is over`,
    };
  }
  const wasOver = readiness === "completed";
  return {
    button: wasOver ? "It isn’t over" : "Take it back",
    title: wasOver ? `Isn’t the ${name} over?` : `Hasn’t the ${name} begun?`,
    description: wasOver
      ? "It goes back to going on now. What you write stays on its record."
      : "It goes back to what its checks say. What you write stays on its record.",
    confirm: "Take it back",
    done: wasOver ? `The ${name} is going on again` : `The ${name} isn’t live any more`,
  };
}

/** The function whose "Go live" is the page's gold button: the first that is ready on its own day, if any is. */
export const goldFunctionId = (functions: readonly FunctionChecks[], now: Date): string | null =>
  functions.find(({ function: fn, readiness }) => readiness === "ready" && isOnItsDay(fn, now))
    ?.function.id ?? null;
