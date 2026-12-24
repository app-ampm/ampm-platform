/*
 * What the team has to do for Rhea's wedding (module J, D-319): one task late, some due, one that waits for another,
 * one that is stuck and one done, between whoever leads it, the creative and the vendor coordinator. Synthetic
 * throughout (data.md). Made once, for a wedding with no task at all, so re-seeding never undoes what was done with them since.
 */
import { indiaDay } from "@ampm/core";

import { storedDay } from "../src/db/stored-times.js";
import type { Prisma, PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

type SeedTask = Pick<
  Prisma.TaskUncheckedCreateInput,
  "title" | "description" | "priority" | "status" | "blockedReason"
> & {
  readonly who: "leadUserId" | "staffUserId" | "vendorsUserId";
  /** Days from today; no day at all when absent. */
  readonly due?: number;
  /** The kind of function it is for; the whole wedding when absent. */
  readonly on?: string;
  /** Its steps, and how many of them are done. */
  readonly steps?: readonly [done: number, ...titles: string[]];
  /** The task it waits for, by its title. */
  readonly after?: string;
};

const GUEST_COUNT = "Agree the number of guests with the hotel";

const TASKS: readonly SeedTask[] = [
  {
    title: "Ask the family for their list of songs",
    who: "leadUserId",
    due: -9,
    on: "sangeet",
    status: "completed",
  },
  {
    title: "Send the lawn’s measurements to the florist",
    who: "staffUserId",
    due: -2,
    on: "sangeet",
    priority: "high",
  },
  { title: GUEST_COUNT, who: "leadUserId", due: 0, status: "in_progress" },
  {
    title: "Draw the seating for the sangeet",
    who: "staffUserId",
    due: 6,
    on: "sangeet",
    after: GUEST_COUNT,
    steps: [0, "Tables around the dance floor", "Where the grandparents sit", "The band’s way in"],
  },
  {
    title: "Get the permission for music after ten",
    who: "leadUserId",
    due: 12,
    on: "sangeet",
    status: "blocked",
    blockedReason: "The office opens again on Monday.",
    priority: "high",
  },
  {
    title: "Book the henna artists’ rooms",
    who: "leadUserId",
    due: 20,
    on: "mehendi",
    steps: [1, "Count the artists", "Ask the hotel for two rooms"],
  },
  {
    title: "Ask the photographers who drives them",
    who: "vendorsUserId",
    due: 3,
  },
  {
    title: "Choose flowers for the canopy with Rhea",
    who: "staffUserId",
    description: "She likes jasmine. Her mother asked for marigolds.",
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;
/** A day counted from today in India, where the team's day is reckoned. */
const inDays = (days: number): Date =>
  new Date(storedDay(indiaDay(new Date())).getTime() + days * DAY_MS);

const stepsOf = (steps: SeedTask["steps"], createdBy: string) => {
  const [done = 0, ...titles] = steps ?? [];
  return titles.map((title, sortOrder) => ({
    title,
    sortOrder,
    createdBy,
    doneAt: sortOrder < done ? new Date() : null,
  }));
};

/** Seeds them; run after the wedding, its team and its functions. */
export async function seedWeddingTasks(prisma: PrismaClient, wedding: SeedWedding): Promise<void> {
  const { projectId, leadUserId: createdBy } = wedding;
  if ((await prisma.task.count({ where: { projectId } })) > 0) return;
  const functions = await prisma.weddingFunction.findMany({
    where: { projectId, deletedAt: null },
    select: { id: true, functionType: { select: { typeKey: true } } },
  });
  const functionIds = new Map(functions.map((fn) => [fn.functionType.typeKey, fn.id]));
  const ids = new Map<string, string>();
  for (const { who, due, on, steps, after, ...fields } of TASKS) {
    const waitsFor = after && ids.get(after);
    const { id } = await prisma.task.create({
      data: {
        ...fields,
        projectId,
        createdBy,
        functionId: (on && functionIds.get(on)) ?? null,
        ownerUserId: wedding[who],
        dueDate: due === undefined ? null : inDays(due),
        closedAt: fields.status === "completed" ? inDays(-10) : null,
        steps: { create: stepsOf(steps, createdBy) },
        ...(waitsFor && { waitsFor: { create: { dependsOnTaskId: waitsFor, createdBy } } }),
      },
      select: { id: true },
    });
    ids.set(fields.title, id);
  }
}
