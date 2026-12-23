import { wordsAskedFor, type ClientRequestMove, type StaffClientRequestDetail } from "@ampm/core";
import type { ButtonProps } from "@ampm/ui";

/*
 * What someone of the team can say to a family, and what each does to the request (permission-matrix §7). The
 * server says which they may do, in `can`; here they get their words and their order. No fetching.
 */

/** A move of the request, or words to the family that move nothing. */
export type AnswerKey = ClientRequestMove | "write";

export interface AnswerAction {
  readonly key: AnswerKey;
  readonly label: string;
  readonly variant: NonNullable<ButtonProps["variant"]>;
  /** What the page says once it is done; null where the thread shows it. */
  readonly said: string | null;
}

const ACTIONS: Readonly<Record<AnswerKey, AnswerAction>> = {
  answered: {
    key: "answered",
    label: "Send this answer",
    variant: "primary",
    said: "Your answer is with them",
  },
  accepted: {
    key: "accepted",
    label: "Say yes",
    variant: "primary",
    said: "They know it’s a yes. Mark it done once it is",
  },
  implemented: {
    key: "implemented",
    label: "Mark it done",
    variant: "highlight",
    said: "It’s done, and they know",
  },
  clarification_requested: {
    key: "clarification_requested",
    label: "Ask them something",
    variant: "secondary",
    said: "Your question is with them",
  },
  under_review: {
    key: "under_review",
    label: "Look at it again",
    variant: "secondary",
    said: "It’s being checked again",
  },
  write: { key: "write", label: "Just write to them", variant: "secondary", said: null },
  rejected: {
    key: "rejected",
    label: "Say no",
    variant: "destructive",
    said: "They know it can’t be done",
  },
  closed: { key: "closed", label: "Close it", variant: "ghost", said: "The request is closed" },
};

/** What settles it, the one button that stands out. */
const MAIN: readonly AnswerKey[] = ["answered", "accepted", "implemented"];
const OTHERS: readonly AnswerKey[] = [
  "clarification_requested",
  "write",
  "under_review",
  "rejected",
  "closed",
];

export interface AnswerActions {
  readonly main: AnswerAction | null;
  readonly others: readonly AnswerAction[];
}

/**
 * The buttons under the answer: the one that settles it, then the rest. Where nothing settles it yet, writing
 * to the family stands out.
 *
 * @example
 * answerActions(request); // { main: { label: "Send this answer" }, others: [{ label: "Ask them something" }, …] }
 */
export function answerActions({ can }: Pick<StaffClientRequestDetail, "can">): AnswerActions {
  const open = new Set<AnswerKey>([...can.moves, ...(can.canWrite ? (["write"] as const) : [])]);
  const settles = MAIN.find((key) => open.has(key));
  const others = OTHERS.filter((key) => open.has(key));
  if (settles) return { main: ACTIONS[settles], others: others.map((key) => ACTIONS[key]) };
  if (!open.has("write")) return { main: null, others: others.map((key) => ACTIONS[key]) };
  const write: AnswerAction = { ...ACTIONS.write, label: "Send it to them", variant: "primary" };
  return {
    main: write,
    others: others.filter((key) => key !== "write").map((key) => ACTIONS[key]),
  };
}

/** What to ask for when they press it with nothing written; null where no words are needed. */
export const wordsMissing = (key: AnswerKey): string | null =>
  key === "write" ? "Write what to tell them" : wordsAskedFor(key);

/** Over the box: an answer where one can be given, a message to them where not. */
export const answerLabel = (main: AnswerAction | null): string =>
  main?.key === "answered" || main?.key === "accepted" ? "Your answer" : "Write to them";

/** Why the reader can't settle a change they look after; undefined where they can, or it is none of theirs. */
export function whoDecides({
  requestType,
  status,
  cost,
  can,
}: Pick<StaffClientRequestDetail, "requestType" | "status" | "cost" | "can">): string | undefined {
  const isUndecided = requestType === "change_request" && status === "under_review";
  if (!isUndecided || !can.canWrite || can.moves.includes("accepted")) return undefined;
  if (cost?.needsSuperAdmin) {
    const share = cost.ofTotal === null ? "" : ` by ${cost.ofTotal}%`;
    return `It moves the whole budget${share}, so only a Super Admin says yes to it.`;
  }
  return "The Project Manager says yes or no to a change. You can ask the family, and write to them.";
}
