import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { CommentsModule } from "../comments/comments.module.js";
import { DocumentsModule } from "../documents/documents.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { LateTaskReads } from "./late-tasks.service.js";
import { ReviewTasksRepository } from "./review-tasks.repository.js";
import { ReviewTasks } from "./review-tasks.service.js";
import { TaskAccess } from "./task-access.service.js";
import { TaskComments } from "./task-comments.service.js";
import { TaskDays } from "./task-days.service.js";
import { TaskFiles } from "./task-files.service.js";
import { TaskLinksRepository } from "./task-links.repository.js";
import { TaskLinksService } from "./task-links.service.js";
import { TaskNotices } from "./task-notices.js";
import { TaskPartsController } from "./task-parts.controller.js";
import { TaskPeople } from "./task-people.service.js";
import { TaskStatusService } from "./task-status.service.js";
import { TaskStepsRepository } from "./task-steps.repository.js";
import { TaskStepsService } from "./task-steps.service.js";
import { TaskStandingsRepository } from "./task-standings.repository.js";
import { TaskStandings } from "./task-standings.service.js";
import { TasksController } from "./tasks.controller.js";
import { TasksRepository } from "./tasks.repository.js";
import { TasksService } from "./tasks.service.js";

/**
 * Module M — Tasks (phase 2 slice 2c): what the team has to do, for a wedding or for AMPM itself, behind the
 * `weddings` feature switch. It stands on the projects module, which says whose wedding it is and who is on
 * it, and imports nothing of what has something to do: a task's function is tied to its wedding by a foreign
 * key, not by asking the functions module. PrismaService and the audit kernel are @Global.
 */
@Module({
  imports: [PolicyModule, NotificationModule, CommentsModule, DocumentsModule, ProjectsModule],
  controllers: [TasksController, TaskPartsController],
  providers: [
    WeddingsFeatureGuard,
    TasksRepository,
    TaskStepsRepository,
    TaskLinksRepository,
    TaskAccess,
    TaskPeople,
    TaskNotices,
    TaskFiles,
    TaskComments,
    TasksService,
    TaskStatusService,
    TaskStepsService,
    TaskLinksService,
    ReviewTasksRepository,
    ReviewTasks,
    LateTaskReads,
    TaskDays,
    TaskStandingsRepository,
    TaskStandings,
  ],
  // A large change of a wedding is given out as tasks by the module that finds whom it touches (D-327). The team's
  // home and a wedding's own page say what is late (D-340), and its calendar what is due when (D-341). A report counts how far each has got (D-342).
  exports: [
    TasksRepository,
    ReviewTasks,
    LateTaskReads,
    TaskDays,
    TaskStandings,
    TaskStatusService,
  ],
})
export class TasksModule {}
