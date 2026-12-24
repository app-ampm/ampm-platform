-- Tasks (phase 2 slice 2c, data-model §15, D-319). Expand only: three new tables, and a second unique index on
-- functions so that a task's function can be shown to be one of its own wedding's by its foreign key. That table
-- is as new as this one (20270111000000) and holds a handful of rows, so its index is built at once.

SET lock_timeout = '5s';

CREATE TYPE "task_status" AS ENUM ('not_started', 'in_progress', 'blocked', 'completed', 'cancelled');
CREATE TYPE "task_priority" AS ENUM ('low', 'normal', 'high', 'urgent');

CREATE TABLE "tasks" (
    "id" UUID NOT NULL,
    "project_id" UUID,
    "function_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "owner_user_id" UUID NOT NULL,
    "due_date" DATE,
    "due_time" TIME(0),
    "priority" "task_priority" NOT NULL DEFAULT 'normal',
    "status" "task_status" NOT NULL DEFAULT 'not_started',
    "blocked_reason" VARCHAR(1000),
    "closed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "tasks_time_has_its_day" CHECK ("due_time" IS NULL OR "due_date" IS NOT NULL),
    -- MATCH SIMPLE lets a pair with a null through, so a function without its wedding is refused here.
    CONSTRAINT "tasks_function_has_its_wedding" CHECK ("function_id" IS NULL OR "project_id" IS NOT NULL),
    CONSTRAINT "tasks_stuck_with_its_reason" CHECK (("status" = 'blocked') = ("blocked_reason" IS NOT NULL)),
    CONSTRAINT "tasks_closed_with_its_date" CHECK (
        ("status" IN ('completed', 'cancelled')) = ("closed_at" IS NOT NULL)
    )
);

CREATE TABLE "task_steps" (
    "id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "due_date" DATE,
    "done_at" TIMESTAMPTZ(6),
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "task_steps_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "task_dependencies" (
    "id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "depends_on_task_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "task_dependencies_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "task_dependencies_not_on_itself" CHECK ("task_id" <> "depends_on_task_id")
);

CREATE INDEX "tasks_project_id_status_idx" ON "tasks"("project_id", "status");
CREATE INDEX "tasks_owner_user_id_status_idx" ON "tasks"("owner_user_id", "status");
CREATE INDEX "tasks_status_due_date_idx" ON "tasks"("status", "due_date");
CREATE INDEX "tasks_function_id_project_id_idx" ON "tasks"("function_id", "project_id");
CREATE INDEX "tasks_created_by_idx" ON "tasks"("created_by");
CREATE INDEX "tasks_deleted_at_idx" ON "tasks"("deleted_at");
CREATE INDEX "task_steps_task_id_idx" ON "task_steps"("task_id");
CREATE INDEX "task_steps_deleted_at_idx" ON "task_steps"("deleted_at");
CREATE INDEX "task_dependencies_task_id_idx" ON "task_dependencies"("task_id");
CREATE INDEX "task_dependencies_depends_on_task_id_idx" ON "task_dependencies"("depends_on_task_id");
CREATE INDEX "task_dependencies_deleted_at_idx" ON "task_dependencies"("deleted_at");
CREATE UNIQUE INDEX "task_dependencies_one_live_pair" ON "task_dependencies"("task_id", "depends_on_task_id")
    WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX "functions_id_project_id_key" ON "functions"("id", "project_id");

ALTER TABLE "tasks" ADD CONSTRAINT "tasks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "task_steps" ADD CONSTRAINT "task_steps_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "task_dependencies" ADD CONSTRAINT "task_dependencies_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "task_dependencies" ADD CONSTRAINT "task_dependencies_depends_on_task_id_fkey" FOREIGN KEY ("depends_on_task_id") REFERENCES "tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
