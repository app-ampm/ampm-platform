import type { Prisma, TaskStatus } from "../generated/prisma/client.js";

/** Where a task still has to be done. */
export const OPEN_TASK: TaskStatus[] = ["not_started", "in_progress", "blocked"];

/**
 * A wedding's large changes that somebody has still to look at (D-327): one of the tasks given out for it is open.
 * The projects module stands under the tasks, so its list cannot ask them; this is the recorded read shortcut of
 * D-063, through the wedding's own relation.
 */
export const OPEN_CHANGE = {
  withdrawnAt: null,
  deletedAt: null,
  tasks: { some: { deletedAt: null, status: { in: OPEN_TASK } } },
} as const satisfies Prisma.WeddingChangeWhereInput;

/**
 * What a family was promised on a line of its budget: a change they asked for, that AMPM said yes to and they
 * have not taken back, until they approve the amount that comes of it.
 */
export const PROMISED_CHANGE = {
  kind: "client_request",
  agreedAt: null,
  deletedAt: null,
  clientRequest: { status: { not: "withdrawn" } },
} as const satisfies Prisma.WeddingChangeWhereInput;
