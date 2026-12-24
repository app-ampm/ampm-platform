import { Controller, Delete, Get, HttpCode, Patch, Post, Req, UseGuards } from "@nestjs/common";
import {
  MAX_DOCUMENT_UPLOAD_BYTES,
  taskCommentCreate,
  taskCommentListQuery,
  taskFileUploadQuery,
  taskLinkRequest,
  taskStepCreateRequest,
  taskStepUpdateRequest,
  uuid,
  type DocumentLinkView,
  type TaskComment,
  type TaskCommentCreate,
  type TaskCommentListQuery,
  type TaskCommentPage,
  type TaskDetail,
  type TaskFileUploadQuery,
  type TaskLinkRequest,
  type TaskStepCreateRequest,
  type TaskStepUpdateRequest,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../common/bounded-body.js";
import { UploadRoute } from "../../common/upload-slot/upload-route.decorator.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import {
  AuditExempt,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { TaskComments } from "./task-comments.service.js";
import { TaskFiles } from "./task-files.service.js";
import { TaskLinksService } from "./task-links.service.js";
import { TaskStepsService } from "./task-steps.service.js";
import { TasksService } from "./tasks.service.js";

const taskParam = z.object({ taskId: uuid });
const stepParam = z.object({ taskId: uuid, stepId: uuid });
const linkParam = z.object({ taskId: uuid, otherId: uuid });
const fileParam = z.object({ taskId: uuid, documentId: uuid });

type TaskParam = z.infer<typeof taskParam>;
type StepParam = z.infer<typeof stepParam>;
type LinkParam = z.infer<typeof linkParam>;
type FileParam = z.infer<typeof fileParam>;

const READ = "tasks.tasks.read";
const UPDATE = "tasks.tasks.update";
const LINKS = "tasks.task_dependencies";
/** A task is found by its own id, so `TaskAccess` keeps each caller to those they reach. */
const ACROSS = { acrossProjects: true } as const;

/** What one task holds (TW-71): its steps, what it waits for, the talk about it and its files. */
@Controller("tasks/:taskId")
@UseGuards(WeddingsFeatureGuard)
export class TaskPartsController {
  constructor(
    private readonly tasks: TasksService,
    private readonly steps: TaskStepsService,
    private readonly links: TaskLinksService,
    private readonly comments: TaskComments,
    private readonly files: TaskFiles,
  ) {}

  @Post("steps")
  @HttpCode(201)
  @RequirePermission(UPDATE, ACROSS)
  @SelfAudited()
  addStep(
    @ZodParams(taskParam) { taskId }: TaskParam,
    @ZodBody(taskStepCreateRequest) body: TaskStepCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskDetail> {
    return this.steps.add(principal, taskId, body);
  }

  @Patch("steps/:stepId")
  @RequirePermission(UPDATE, ACROSS)
  @SelfAudited()
  updateStep(
    @ZodParams(stepParam) { taskId, stepId }: StepParam,
    @ZodBody(taskStepUpdateRequest) body: TaskStepUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskDetail> {
    return this.steps.update(principal, taskId, stepId, body);
  }

  @Delete("steps/:stepId")
  @RequirePermission(UPDATE, ACROSS)
  @SelfAudited()
  removeStep(
    @ZodParams(stepParam) { taskId, stepId }: StepParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskDetail> {
    return this.steps.remove(principal, taskId, stepId);
  }

  @Post("waits-for")
  @HttpCode(201)
  @RequirePermission(`${LINKS}.create`, ACROSS)
  @SelfAudited()
  addLink(
    @ZodParams(taskParam) { taskId }: TaskParam,
    @ZodBody(taskLinkRequest) body: TaskLinkRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskDetail> {
    return this.links.add(principal, taskId, body.taskId);
  }

  @Delete("waits-for/:otherId")
  @RequirePermission(`${LINKS}.delete`, ACROSS)
  @SelfAudited()
  removeLink(
    @ZodParams(linkParam) { taskId, otherId }: LinkParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskDetail> {
    return this.links.remove(principal, taskId, otherId);
  }

  @Get("comments")
  @RequirePermission(READ, ACROSS)
  listComments(
    @ZodParams(taskParam) { taskId }: TaskParam,
    @ZodQuery(taskCommentListQuery) query: TaskCommentListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskCommentPage> {
    return this.comments.list(principal, taskId, query);
  }

  @Post("comments")
  @HttpCode(201)
  @RequirePermission(READ, ACROSS)
  @AuditExempt("a comment is its own append-only record: who wrote it, when, and what it says")
  addComment(
    @ZodParams(taskParam) { taskId }: TaskParam,
    @ZodBody(taskCommentCreate) { body }: TaskCommentCreate,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskComment> {
    return this.comments.add(principal, taskId, body);
  }

  // The raw file bytes are the request body (application/octet-stream), read here, after the guards
  // and in an upload slot (D-187); content, not extension, decides type.
  @Post("files")
  @HttpCode(201)
  @RequirePermission(UPDATE, ACROSS)
  @UploadRoute()
  @SelfAudited()
  async addFile(
    @ZodParams(taskParam) { taskId }: TaskParam,
    @ZodQuery(taskFileUploadQuery) { title }: TaskFileUploadQuery,
    @Req() req: Request,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskDetail> {
    const task = await this.files.forUpload(principal, taskId);
    const bytes = await readBoundedBody(req, octetStreamBody(MAX_DOCUMENT_UPLOAD_BYTES));
    await this.files.add(principal, task, { title, bytes });
    return this.tasks.get(principal, taskId);
  }

  @Post("files/:documentId/link")
  @HttpCode(201)
  @RequirePermission(READ, ACROSS)
  @SelfAudited()
  fileLink(
    @ZodParams(fileParam) { taskId, documentId }: FileParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DocumentLinkView> {
    return this.files.link(principal, taskId, documentId);
  }

  @Delete("files/:documentId")
  @RequirePermission(UPDATE, ACROSS)
  @SelfAudited()
  async removeFile(
    @ZodParams(fileParam) { taskId, documentId }: FileParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskDetail> {
    await this.files.remove(principal, taskId, documentId);
    return this.tasks.get(principal, taskId);
  }
}
