import { Injectable } from "@nestjs/common";
import type { TaskComment, TaskCommentListQuery, TaskCommentPage } from "@ampm/core";

import { staffId, type Principal } from "../../policy/principal.types.js";
import { CommentsRepository, type CommentSubject } from "../comments/comments.repository.js";
import { TaskAccess } from "./task-access.service.js";
import { TaskNotices } from "./task-notices.js";
import { toComment } from "./tasks.view.js";

const subjectOf = (taskId: string): CommentSubject => ({ entityType: "task", entityId: taskId });

/**
 * The talk about a task (TW-71), between the people who can open it. Every line is the team's own, and is its
 * own record: who wrote it, when, and what it says. It goes on after the task is done, and stops when its
 * wedding is closed.
 */
@Injectable()
export class TaskComments {
  constructor(
    private readonly access: TaskAccess,
    private readonly comments: CommentsRepository,
    private readonly notices: TaskNotices,
  ) {}

  async list(
    principal: Principal,
    taskId: string,
    query: TaskCommentListQuery,
  ): Promise<TaskCommentPage> {
    await this.access.require(principal, taskId);
    const { rows, nextCursor } = await this.comments.page(subjectOf(taskId), query, true);
    return { items: rows.map(toComment), nextCursor };
  }

  async add(principal: Principal, taskId: string, body: string): Promise<TaskComment> {
    const authorUserId = staffId(principal);
    const { task, comment } = await this.access.change(
      principal,
      taskId,
      "read",
      async (row, tx) => {
        const line = { subject: subjectOf(taskId), authorUserId, body, isInternal: true };
        return { task: row, comment: await this.comments.create(line, tx) };
      },
    );
    await this.notices.commented(task, authorUserId);
    return toComment(comment);
  }
}
