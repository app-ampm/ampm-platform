import { randomUUID } from "node:crypto";

import {
  RSVP_NOTICE_VERSION,
  type GuestLink,
  type Household,
  type RsvpReplyRequestInput,
} from "@ampm/core";
import type { Test } from "supertest";

import type { Prisma } from "../src/generated/prisma/client.js";
import { startRsvp, type RsvpSuite } from "./rsvp-suite.js";

type Reply = RsvpReplyRequestInput;
type Of = Pick<Household, "id">;

/** The answers of a household, as the team reads them. */
const ANSWER = { status: true, responseSource: true, respondedAt: true, functionId: true } as const;

/** A household with its page open. */
export interface OpenedPage {
  readonly household: Household;
  readonly link: GuestLink & { secret: string };
  readonly session: string;
}

/** One wedding with a haldi and a sangeet, and households of two that reply from their links. */
export interface RepliesSuite {
  readonly rsvp: RsvpSuite;
  readonly projectId: string;
  readonly haldi: string;
  readonly sangeet: string;
  /** Asha asked to both functions and Kabir to the sangeet; `extra` is of the household. */
  opened(extra?: object): Promise<OpenedPage>;
  /** Asha comes to the haldi alone, and Kabir to the sangeet. */
  replyOf(household: Household, more?: Partial<Reply>): Reply;
  send(session: string, reply: Reply): Test;
  answersIn(
    household: Of,
  ): Promise<Prisma.GuestFunctionAttendanceGetPayload<{ select: typeof ANSWER }>[]>;
  repliesOf(household: Of): Promise<Prisma.RsvpResponseGetPayload<object>[]>;
}

const oneReply =
  (haldi: string, sangeet: string): RepliesSuite["replyOf"] =>
  ({ guests: [asha, kabir] }, more = {}) => ({
    sendId: randomUUID(),
    noticeVersion: RSVP_NOTICE_VERSION,
    guests: [
      {
        id: asha?.id ?? "",
        answers: [
          { functionId: haldi, isComing: true },
          { functionId: sangeet, isComing: false },
        ],
        dietaryPreference: "jain",
      },
      {
        id: kabir?.id ?? "",
        answers: [{ functionId: sangeet, isComing: true }],
        dietaryPreference: "veg",
        allergiesText: "Peanuts",
      },
    ],
    ...more,
  });

/**
 * Starts the suite of the guests' pages (`startRsvp`) with a wedding whose households reply.
 *
 * @example
 * let on: RepliesSuite;
 * beforeAll(async () => (on = await startReplies("E2E-Reply")));
 */
export async function startReplies(tag: string): Promise<RepliesSuite> {
  const rsvp = await startRsvp(tag);
  const { prisma } = rsvp.suite;
  const projectId = await rsvp.rsvpWedding("Replies");
  const haldi = (await rsvp.add(projectId, { name: "Haldi" })).id;
  const sangeet = (await rsvp.add(projectId, { name: "Sangeet" })).id;
  let count = 0;
  return {
    rsvp,
    projectId,
    haldi,
    sangeet,
    replyOf: oneReply(haldi, sangeet),
    opened: async (extra = {}) => {
      count += 1;
      const household = await rsvp.household(projectId, {
        name: `Sen ${count}`,
        guests: [
          { firstName: "Asha", lastName: "Sen", functionIds: [haldi, sangeet] },
          { firstName: "Kabir", lastName: "Sen", functionIds: [sangeet] },
        ],
        ...extra,
      });
      const link = await rsvp.link(projectId, { scope: "household", householdId: household.id });
      const { sessionToken: session } = await rsvp.start(link.secret);
      await rsvp.guest("post", "confirm", {}, session);
      return { household, link, session };
    },
    send: (session, reply) => rsvp.guest("post", "reply", reply, session),
    answersIn: ({ id }) =>
      prisma.guestFunctionAttendance.findMany({
        where: { guest: { familyGroupId: id } },
        select: ANSWER,
      }),
    repliesOf: ({ id }) =>
      prisma.rsvpResponse.findMany({
        where: { familyGroupId: id },
        orderBy: { submittedAt: "asc" },
      }),
  };
}
