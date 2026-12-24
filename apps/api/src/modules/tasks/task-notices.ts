import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import { TaskPeople } from "./task-people.service.js";
import type { WaitingTask } from "./task-links.repository.js";
import type { TaskRow } from "./tasks.repository.js";

const FAILURE = "tasks.notice_failed";

/** What a notice needs of the task it is about. */
type NoticedTask = Pick<TaskRow, "id" | "projectId">;

/**
 * What the team hears of its tasks (slice 2c), sent after the change commits: never of what they did
 * themselves, and only where they can open the task the notice leads to. What is late is not sent; it is on
 * their home and counted on their menu.
 */
@Injectable()
export class TaskNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly people: TaskPeople,
  ) {}

  /** Somebody was given it, new or from someone else. */
  async given(task: NoticedTask, ownerUserId: string, actorId: string): Promise<void> {
    await this.tell("task.given", task, [ownerUserId], actorId);
  }

  /** It is stuck: whoever gave it out hears, and whoever runs the wedding. */
  async stuck(task: TaskRow, actorId: string): Promise<void> {
    const helpers = [task.createdBy, task.project?.projectLeadUserId ?? null];
    await this.tell("task.stuck", task, helpers, actorId);
  }

  /** What these waited for is done, so they can start. */
  async ready(tasks: readonly WaitingTask[], actorId: string): Promise<void> {
    await Promise.all(
      tasks.map((task) => this.tell("task.ready", task, [task.ownerUserId], actorId)),
    );
  }

  /** Somebody wrote on it: whoever does it hears, and whoever gave it out. */
  async commented(task: TaskRow, actorId: string): Promise<void> {
    await this.tell("task.comment", task, [task.ownerUserId, task.createdBy], actorId);
  }

  private async tell(
    key: string,
    { id, projectId }: NoticedTask,
    people: readonly (string | null)[],
    actorId: string,
  ): Promise<void> {
    const others = [...new Set(people)].filter((userId) => userId !== null && userId !== actorId);
    if (others.length === 0) return;
    const who = async () => [...(await this.people.openers(projectId, others as string[]))];
    await this.sender.tell(who, key, { entityType: "task", entityId: id }, FAILURE);
  }
}
