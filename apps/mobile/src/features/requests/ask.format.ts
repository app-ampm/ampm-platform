import type {
  ClientFunction,
  ClientRequestTopic,
  ClientWeddingView,
  RequestType,
} from "@ampm/core";
import { weddingRequestTypes } from "@ampm/policy";
import type { FunctionColour, SegmentedControlOption } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";

import type { Lead } from "./requests.format";

/* The words and the choices of the form a family asks AMPM with (CP-36's "New"). No fetching. */

const KINDS: Readonly<Record<RequestType, { readonly label: string; readonly ask: string }>> = {
  question: { label: "A question", ask: "What would you like to know?" },
  change_request: { label: "A change", ask: "What would you like?" },
  support: { label: "Help", ask: "What do you need help with?" },
};

const ACCESS = { closed: "closed_in_window", on_hold: "on_hold" } as const;

/** What a family may ask of this wedding: anything while it is planned or on hold, help alone once it is over. */
export function kindsFor(status: ClientWeddingView["status"] | undefined): readonly RequestType[] {
  const access = status === "closed" || status === "on_hold" ? ACCESS[status] : "active";
  return weddingRequestTypes(access);
}

export const kindOptions = (kinds: readonly RequestType[]): readonly SegmentedControlOption[] =>
  kinds.map((value) => ({ value, label: KINDS[value].label }));

/** "A question", "A change", "Help". */
export const kindLabel = (kind: RequestType): string => KINDS[kind].label;

/** Over the box: what to write, by what it is. */
export const askLabel = (kind: RequestType): string => KINDS[kind].ask;

/** One thing a request may be about, and how its chip looks. */
export interface AboutChoice {
  /** The function's id, or the topic. */
  readonly key: string;
  readonly label: string;
  readonly of?: FunctionColour | undefined;
}

const TOPICS: readonly (AboutChoice & { readonly key: ClientRequestTopic })[] = [
  { key: "hotel", label: "Hotel" },
  { key: "guests", label: "Guests" },
  { key: "money", label: "Money" },
];

/** A function as either side reads it, the family or the team. */
type AboutFunction = Pick<ClientFunction, "id" | "name" | "status"> & {
  readonly type: { readonly key: string };
};

/** The wedding's functions, those called off left out, then what every wedding has. */
export const aboutChoices = (functions: readonly AboutFunction[]): readonly AboutChoice[] => [
  ...functions
    .filter(({ status }) => status !== "cancelled")
    .map(({ id, name, type }) => ({ key: id, label: name, of: functionLook(type).colour })),
  ...TOPICS,
];

/** What the API is told of the choice: one of the topics, a function, or nothing. */
export function aboutFields(key: string | null): {
  readonly topic: ClientRequestTopic | null;
  readonly functionId: string | null;
} {
  const topic = TOPICS.find((choice) => choice.key === key)?.key ?? null;
  return { topic, functionId: topic ? null : key };
}

/** By the way to send it: who it goes to, and what a change needs before it happens. */
export function sendNote(
  kind: RequestType,
  status: ClientWeddingView["status"] | undefined,
  lead: Lead,
): string {
  if (status === "closed") return "Your wedding is over, and you can still ask for help here.";
  if (status === "on_hold")
    return "Your wedding is on hold. You can still ask, and any change waits until it starts again.";
  if (kind !== "change_request")
    return `${lead.fullName ? `${lead.name}, or someone on your team,` : "Someone at AMPM"} writes back here.`;
  const checks = lead.fullName ? `${lead.name} checks` : "We check";
  return `${checks} what it changes. If the plan or the price moves, you approve that part first.`;
}
