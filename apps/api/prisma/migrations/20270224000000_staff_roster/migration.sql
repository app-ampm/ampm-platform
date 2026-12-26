-- Who of AMPM's is where at a wedding, and from when to when (phase 4 slice 2c, TW-72, D-409). Expand only: one new
-- table.

SET lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "shift_status" AS ENUM ('planned', 'confirmed', 'on_duty', 'off_duty', 'cancelled');

-- CreateTable
CREATE TABLE "staff_assignments" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "function_id" UUID,
    "user_id" UUID NOT NULL,
    "on_site_role" VARCHAR(40) NOT NULL,
    "shift_start" TIMESTAMPTZ(6) NOT NULL,
    "shift_end" TIMESTAMPTZ(6) NOT NULL,
    "status" "shift_status" NOT NULL DEFAULT 'planned',
    "notes" TEXT,
    "told_at" TIMESTAMPTZ(6),
    "on_duty_at" TIMESTAMPTZ(6),
    "off_duty_at" TIMESTAMPTZ(6),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "staff_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "staff_assignments_project_id_idx" ON "staff_assignments"("project_id");

-- CreateIndex
CREATE INDEX "staff_assignments_function_id_project_id_idx" ON "staff_assignments"("function_id", "project_id");

-- CreateIndex
CREATE INDEX "staff_assignments_user_id_shift_start_idx" ON "staff_assignments"("user_id", "shift_start");

-- CreateIndex
CREATE INDEX "staff_assignments_deleted_at_idx" ON "staff_assignments"("deleted_at");

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "staff_assignments"
    ADD CONSTRAINT "staff_assignments_times" CHECK ("shift_end" > "shift_start");
