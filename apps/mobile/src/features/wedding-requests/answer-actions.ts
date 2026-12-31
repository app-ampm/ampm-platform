import { wordsAskedFor, type ClientRequestMove, type StaffClientRequestDetail } from "@ampm/core";

/*
 * What someone of the team can say to a family, and what each does to the request (permission-matrix §7). The
 * server says which they may do, in `can`; here they get their words and their order. No fetching.
 */

/** A move of the request, or words to the family that move nothing. */
export type AnswerKey = ClientRequestMove | "write";

export interface AnswerAction {
  readonly key: AnswerKey;
  /** What is next for the request, as "What’s next" offers it. */
  readonly label: string;
  /** What the page says once it is done; null where the thread shows it. */
  readonly said: string | null;
}

/** In one order everywhere. */
const ACTIONS: readonly AnswerAction[] = [
  { key: "answered", label: "Answer it", said: "Your answer is with them" },
  { key: "accepted", label: "Say yes", said: "They know it’s a yes. Mark it done once it is" },
  { key: "implemented", label: "Mark it done", said: "It’s done, and they know" },
  {
    key: "clarification_requested",
    label: "Ask them something",
    said: "Your question is with them",
  },
  { key: "write", label: "Just write to them", said: null },
  { key: "under_review", label: "Look at it again", said: "It’s being checked again" },
  { key: "rejected", label: "Say no", said: "They know it can’t be done" },
  { key: "closed", label: "Close it", said: "The request is closed" },
];

/** What the words do unless something else is chosen. Never a yes or a no: those are always chosen. */
const FIRST: readonly AnswerKey[] = ["answered", "implemented", "write"];

/**
 * What the words to the family can do, the likeliest first: the answer to a question, a change that is done, or just
 * words that move nothing; then the rest. None for a reader.
 *
 * @example
 * answerActions(request); // [{ label: "Answer it" }, { label: "Ask them something" }, …]
 */
export function answerActions({
  status,
  can,
}: Pick<StaffClientRequestDetail, "status" | "can">): readonly AnswerAction[] {
  const open = new Set<AnswerKey>([...can.moves, ...(can.canWrite ? (["write"] as const) : [])]);
  const actions = ACTIONS.filter(({ key }) => open.has(key)).map((action) =>
    action.key === "write" && status === "under_review"
      ? { ...action, label: "We’re checking" }
      : action,
  );
  const first = FIRST.map((key) => actions.find((action) => action.key === key)).find(Boolean);
  return first ? [first, ...actions.filter((action) => action !== first)] : actions;
}

/** What to ask for when they press it with nothing written; null where no words are needed. */
export const wordsMissing = (key: AnswerKey): string | null =>
  key === "write" ? "Write what to tell them" : wordsAskedFor(key);

/** On the button: who reads the words, or what it does where it needs none. */
export const sendLabel = ({ key, label }: AnswerAction, reader: string): string =>
  wordsMissing(key) === null ? label : `Send to ${reader}`;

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
