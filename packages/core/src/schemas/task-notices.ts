import { say, type StaffNotice } from "./staff-notice";

/** What the team is told of its tasks (slice 2c), by template key. Each opens the task. */
export const TASK_NOTICES: Readonly<Record<string, StaffNotice>> = {
  "task.given": say(
    "You have a new task",
    "Open it to see what is needed and by when.",
    "task",
    "beside",
  ),
  "task.stuck": say(
    "Someone is stuck on a task",
    "Open it to see what they are waiting on.",
    "task",
    "beside",
  ),
  "task.ready": say(
    "One of your tasks can start",
    "What it was waiting for is done.",
    "task",
    "none",
  ),
  "task.comment": say("Someone wrote on a task", "Open it to read it and answer.", "task", "none"),
};
