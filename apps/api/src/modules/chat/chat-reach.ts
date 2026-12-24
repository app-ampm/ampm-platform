import type { ConversationTopic } from "@ampm/core";
import { decide, decideReach, holdsKeyFor, type Subject } from "@ampm/policy";

import { anyOf } from "../../db/scoping.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";

/** The staff row of live chat (permission-matrix §5.9 row 259). */
export const CHAT_KEY = "creative.live_chat_conversations_messages";
/** The client's row (§6 "Live chat (Q20)": CRU own conversations). */
const CLIENT_ROW = "live_chat";

export type ChatAction = "read" | "create" | "update";

const TOPIC_SUBJECTS: Record<ConversationTopic, Subject[]> = {
  general: [],
  hotel: ["hotel"],
  guest: ["guest"],
};
const SUBJECT_TOPICS: ConversationTopic[] = ["hotel", "guest"];

/** What a conversation is about, as the matrix's subject conditions read it. */
export function topicSubjects(topic: ConversationTopic): Subject[] {
  return TOPIC_SUBJECTS[topic];
}

/** The facts of one conversation the staff grants are decided on. */
export interface ConversationFacts {
  readonly projectId: string | null;
  readonly topic: ConversationTopic;
}

/** Whether a member of staff's grants reach this conversation for the action. */
export function staffCan(
  principal: Principal,
  action: ChatAction,
  facts: ConversationFacts,
): boolean {
  if (principal.type !== "staff") return false;
  return decide(toPolicyPrincipal(principal), `${CHAT_KEY}.${action}`, {
    projectId: facts.projectId ?? undefined,
    subjects: topicSubjects(facts.topic),
  }).allowed;
}

/**
 * The conversations a member of staff reaches for the action, as a filter; null when no role of theirs
 * holds it. Decided by the engine on each kind of fact the grants can name: every conversation (SA, SM,
 * FA), a topic (Hotel's hotel conversations), the weddings they are a member of (PM, HL, CD, VC), and a
 * topic within them (Guest Relations' guest conversations), so the matrix stays the only source. Someone
 * whose role holds it for its weddings only, on no wedding yet, gets the filter that matches none: their inbox
 * is empty, and any one conversation is absent.
 */
export function staffReach(
  principal: Principal,
  action: ChatAction,
): Prisma.ConversationWhereInput | null {
  if (principal.type !== "staff") return null;
  const caller = toPolicyPrincipal(principal);
  const key = `${CHAT_KEY}.${action}`;
  if (decide(caller, key).allowed) return {};
  const reach: Prisma.ConversationWhereInput[] = [];
  for (const topic of SUBJECT_TOPICS) {
    if (decide(caller, key, { subjects: topicSubjects(topic) }).allowed) reach.push({ topic });
  }
  for (const { projectId } of principal.memberships) {
    if (decide(caller, key, { projectId }).allowed) {
      reach.push({ projectId });
      continue;
    }
    for (const topic of SUBJECT_TOPICS) {
      if (decide(caller, key, { projectId, subjects: topicSubjects(topic) }).allowed) {
        reach.push({ projectId, topic });
      }
    }
  }
  const isHeld = Object.values(TOPIC_SUBJECTS).some((subjects) =>
    holdsKeyFor(caller, key, { subjects }),
  );
  return isHeld ? anyOf(reach) : null;
}

/** Whether the principal is a client whose §6 row grants the action on their own conversations. */
export function clientCan(principal: Principal, action: ChatAction): boolean {
  return principal.type === "client" && decideReach("client", CLIENT_ROW, action).allowed;
}
