import { Injectable } from "@nestjs/common";
import {
  errors,
  TASK_STEPS_MAX,
  type TaskDetail,
  type TaskStepCreateRequest,
  type TaskStepUpdateRequest,
} from "@ampm/core";

import { changesOf, isChanged } from "../../common/changes.js";
import { isoDay, storedDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { assertOpenTask, TaskAccess } from "./task-access.service.js";
import { TaskStepsRepository, type StepPatch, type StepRow } from "./task-steps.repository.js";
import type { TaskRow } from "./tasks.repository.js";
import { TasksService } from "./tasks.service.js";

const toDay = (day: string | null): Date | null => (day === null ? null : storedDay(day));

const asSent = ({ title, dueDate, doneAt }: StepRow) => ({
  title,
  dueDate: dueDate === null ? null : isoDay(dueDate),
  isDone: doneAt !== null,
});

function toPatch({ title, dueDate, isDone }: TaskStepUpdateRequest): StepPatch {
  return {
    ...(title === undefined ? {} : { title }),
    ...(dueDate === undefined ? {} : { dueDate: toDay(dueDate) }),
    ...(isDone === undefined ? {} : { doneAt: isDone ? new Date() : null }),
  };
}

/** The steps of a task (TW-71), for anyone who may change it, while it is open. Each answers with the task. */
@Injectable()
export class TaskStepsService {
  constructor(
    private readonly access: TaskAccess,
    private readonly steps: TaskStepsRepository,
    private readonly tasks: TasksService,
    private readonly audit: AuditService,
  ) {}

  add(principal: Principal, taskId: string, request: TaskStepCreateRequest): Promise<TaskDetail> {
    return this.write(principal, taskId, async (task, tx) => {
      if (task.steps.length >= TASK_STEPS_MAX) {
        throw errors.conflict(`A task can have at most ${TASK_STEPS_MAX} steps`);
      }
      const { title, dueDate } = request;
      const step = await this.steps.add(
        { taskId, title, dueDate: toDay(dueDate) },
        staffId(principal),
        tx,
      );
      await this.record(task, { action: "create", entityId: step.id, after: request }, tx);
    });
  }

  update(
    principal: Principal,
    taskId: string,
    stepId: string,
    request: TaskStepUpdateRequest,
  ): Promise<TaskDetail> {
    return this.write(principal, taskId, async (task, tx) => {
      const step = await this.require(taskId, stepId, tx);
      const changes = changesOf<TaskStepUpdateRequest>(asSent(step), request);
      if (!isChanged(changes)) return;
      await this.steps.update(stepId, toPatch(changes.after), staffId(principal), tx);
      await this.record(task, { action: "update", entityId: stepId, ...changes }, tx);
    });
  }

  remove(principal: Principal, taskId: string, stepId: string): Promise<TaskDetail> {
    return this.write(principal, taskId, async (task, tx) => {
      const { title } = await this.require(taskId, stepId, tx);
      await this.steps.update(stepId, { deletedAt: new Date() }, staffId(principal), tx);
      await this.record(task, { action: "delete", entityId: stepId, before: { title } }, tx);
    });
  }

  private async write(
    principal: Principal,
    taskId: string,
    work: (task: TaskRow, tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<TaskDetail> {
    await this.access.change(principal, taskId, "update", async (task, tx) => {
      assertOpenTask(task);
      await work(task, tx);
    });
    return this.tasks.get(principal, taskId);
  }

  private async require(
    taskId: string,
    stepId: string,
    tx: Prisma.TransactionClient,
  ): Promise<StepRow> {
    const step = await this.steps.find(taskId, stepId, tx);
    if (!step) throw errors.notFound();
    return step;
  }

  private async record(
    { projectId }: TaskRow,
    event: Omit<AuditInput, "entityType" | "projectId">,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.audit.record(
      { entityType: "task_step", projectId: projectId ?? undefined, ...event },
      tx,
    );
  }
}
