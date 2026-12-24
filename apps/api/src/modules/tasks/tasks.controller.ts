import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  taskCreateRequest,
  taskListQuery,
  taskMoveRequest,
  taskOptionsQuery,
  taskOverviewQuery,
  taskUpdateRequest,
  uuid,
  type TaskCreateRequest,
  type TaskDetail,
  type TaskList,
  type TaskListQuery,
  type TaskMoveRequest,
  type TaskOptions,
  type TaskOptionsQuery,
  type TaskOverview,
  type TaskOverviewQuery,
  type TaskRemoved,
  type TaskUpdateRequest,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { TaskStatusService } from "./task-status.service.js";
import { TasksService } from "./tasks.service.js";

const taskParam = z.object({ taskId: uuid });
type TaskParam = z.infer<typeof taskParam>;

const TASKS = "tasks.tasks";
/** A task is found by its own id or in a list, so the services keep each caller to those they reach. */
const ACROSS = { acrossProjects: true } as const;

/**
 * The team's tasks (TW-70, TW-71), behind the `weddings` switch (permission-matrix §5.13). The guard asks only
 * whether the caller works with tasks at all; `taskScope` then says which, every role they hold taken
 * together, and `canTask` what they may do with one.
 */
@Controller("tasks")
@UseGuards(WeddingsFeatureGuard)
export class TasksController {
  constructor(
    private readonly tasks: TasksService,
    private readonly status: TaskStatusService,
  ) {}

  @Get()
  @RequirePermission(`${TASKS}.read`, ACROSS)
  list(
    @ZodQuery(taskListQuery) query: TaskListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskList> {
    return this.tasks.list(principal, query);
  }

  /** The numbers above the board and on the menu. Above `:taskId`, which would take its name. */
  @Get("overview")
  @RequirePermission(`${TASKS}.read`, ACROSS)
  overview(
    @ZodQuery(taskOverviewQuery) query: TaskOverviewQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskOverview> {
    return this.tasks.overview(principal, query);
  }

  /** What the task form offers: the weddings, and the people for the one chosen. */
  @Get("options")
  @RequirePermission(`${TASKS}.create`, ACROSS)
  options(
    @ZodQuery(taskOptionsQuery) { projectId }: TaskOptionsQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskOptions> {
    return this.tasks.options(principal, projectId ?? null);
  }

  @Get(":taskId")
  @RequirePermission(`${TASKS}.read`, ACROSS)
  get(
    @ZodParams(taskParam) { taskId }: TaskParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskDetail> {
    return this.tasks.get(principal, taskId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${TASKS}.create`, ACROSS)
  @SelfAudited()
  create(
    @ZodBody(taskCreateRequest) body: TaskCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskDetail> {
    return this.tasks.create(principal, body);
  }

  @Patch(":taskId")
  @RequirePermission(`${TASKS}.update`, ACROSS)
  @SelfAudited()
  update(
    @ZodParams(taskParam) { taskId }: TaskParam,
    @ZodBody(taskUpdateRequest) body: TaskUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskDetail> {
    return this.tasks.update(principal, taskId, body);
  }

  @Delete(":taskId")
  @RequirePermission(`${TASKS}.delete`, ACROSS)
  @SelfAudited()
  remove(
    @ZodParams(taskParam) { taskId }: TaskParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskRemoved> {
    return this.tasks.remove(principal, taskId);
  }

  /** Moves it along, or back (permission-matrix §7). */
  @Post(":taskId/status")
  @HttpCode(200)
  @RequirePermission(`${TASKS}.update`, ACROSS)
  @SelfAudited()
  move(
    @ZodParams(taskParam) { taskId }: TaskParam,
    @ZodBody(taskMoveRequest) body: TaskMoveRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskDetail> {
    return this.status.move(principal, taskId, body);
  }
}
