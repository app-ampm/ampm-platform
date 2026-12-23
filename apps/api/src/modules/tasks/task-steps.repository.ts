import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../generated/prisma/client.js";

const STEP_SELECT = {
  id: true,
  title: true,
  dueDate: true,
  doneAt: true,
} as const satisfies Prisma.TaskStepSelect;

export type StepRow = Prisma.TaskStepGetPayload<{ select: typeof STEP_SELECT }>;

/** What is written of a step, as it is stored. */
export type StepPatch = Partial<
  Pick<Prisma.TaskStepUncheckedCreateInput, "title" | "dueDate" | "doneAt" | "deletedAt">
>;

/** Queries on `task_steps`, each inside the change that has locked the task they are of. */
@Injectable()
export class TaskStepsRepository {
  find(taskId: string, id: string, tx: Prisma.TransactionClient): Promise<StepRow | null> {
    return tx.taskStep.findFirst({ where: { id, taskId, deletedAt: null }, select: STEP_SELECT });
  }

  /** Adds a step after those the task has. */
  async add(
    step: { readonly taskId: string; readonly title: string; readonly dueDate: Date | null },
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<StepRow> {
    const last = await tx.taskStep.aggregate({
      where: { taskId: step.taskId },
      _max: { sortOrder: true },
    });
    const sortOrder = (last._max.sortOrder ?? 0) + 1;
    return tx.taskStep.create({
      data: { ...step, sortOrder, createdBy: actorId },
      select: STEP_SELECT,
    });
  }

  async update(
    id: string,
    patch: StepPatch,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.taskStep.update({ where: { id }, data: { ...patch, updatedBy: actorId } });
  }
}
