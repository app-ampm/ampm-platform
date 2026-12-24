/*
 * What Rhea has asked of AMPM for her wedding (module I, D-320): one at each point a request can stand, with
 * what was said about it. Synthetic throughout (data.md); written once, so re-seeding keeps what was done
 * with them since.
 */
import { clientRequestTitle } from "@ampm/core";

import type { Prisma, PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

const DAY_MS = 86_400_000;

type Stands = Pick<
  Prisma.ClientRequestUncheckedCreateInput,
  "requestType" | "topic" | "status" | "outcome"
>;

interface SeedRequest extends Stands {
  /** The kind of function it is about, for the one the wedding has. */
  readonly about?: string;
  readonly asked: string;
  /** How many days ago it was asked, and when it came to stand where it does. */
  readonly daysAgo: number;
  readonly since: number;
  readonly said: readonly { readonly by: "ampm" | "family"; readonly body: string }[];
}

const REQUESTS: readonly SeedRequest[] = [
  {
    requestType: "support",
    topic: "money",
    status: "closed",
    outcome: "answered",
    asked: "Could you send me a copy of the first invoice? The email has gone from my inbox.",
    daysAgo: 24,
    since: 20,
    said: [
      {
        by: "ampm",
        body: "It is on your plan page now, under receipts, for whenever you need it.",
      },
    ],
  },
  {
    requestType: "change_request",
    about: "haldi",
    status: "implemented",
    outcome: "accepted",
    asked: "More shade at the haldi, please. It was hot by eleven when we went to look.",
    daysAgo: 16,
    since: 9,
    said: [
      {
        by: "ampm",
        body: "Yes. We can put two more canopies along the pool side, inside the price you have.",
      },
      { by: "family", body: "Lovely, thank you." },
    ],
  },
  {
    requestType: "question",
    topic: "hotel",
    status: "clarification_requested",
    asked: "Is there parking for about sixty cars at the hotel on the wedding day?",
    daysAgo: 5,
    since: 1,
    said: [
      {
        by: "ampm",
        body: "There is room for forty at the gate. How many of your guests come by coach?",
      },
    ],
  },
  {
    requestType: "change_request",
    about: "sangeet",
    status: "under_review",
    asked:
      "Can the cousins have two more songs after the family dances? They have been rehearsing.",
    daysAgo: 3,
    since: 2,
    said: [],
  },
  {
    requestType: "question",
    topic: "guests",
    status: "submitted",
    asked: "Can two families share a suite if they ask to?",
    daysAgo: 0,
    since: 0,
    said: [],
  },
];

const ago = (days: number): Date => new Date(Date.now() - days * DAY_MS);

/** Seeds the requests; run after the wedding's functions, which two of them are about. */
export async function seedWeddingRequests(
  prisma: PrismaClient,
  { projectId, leadUserId, clientUserId }: SeedWedding,
): Promise<void> {
  if ((await prisma.clientRequest.count({ where: { projectId } })) > 0) return;
  const functions = await prisma.weddingFunction.findMany({
    where: { projectId, deletedAt: null },
    select: { id: true, functionType: { select: { typeKey: true } } },
  });
  const functionIds = new Map(functions.map((fn) => [fn.functionType.typeKey, fn.id]));
  for (const [index, { about, asked, daysAgo, since, said, ...stands }] of REQUESTS.entries()) {
    const { id } = await prisma.clientRequest.create({
      data: {
        ...stands,
        projectId,
        number: index + 1,
        functionId: about ? (functionIds.get(about) ?? null) : null,
        title: clientRequestTitle(asked),
        description: asked,
        requestedByUserId: clientUserId,
        assignedUserId: stands.status === "submitted" ? null : leadUserId,
        statusSince: ago(since),
        ...(stands.outcome ? { respondedByUserId: leadUserId, respondedAt: ago(since) } : {}),
        createdAt: ago(daysAgo),
        createdBy: clientUserId,
      },
      select: { id: true },
    });
    for (const { by, body } of said) {
      const authorUserId = by === "ampm" ? leadUserId : clientUserId;
      const written = { authorUserId, createdBy: authorUserId, createdAt: ago(since) };
      await prisma.comment.create({
        data: { ...written, entityType: "client_request", entityId: id, body },
      });
    }
  }
}
