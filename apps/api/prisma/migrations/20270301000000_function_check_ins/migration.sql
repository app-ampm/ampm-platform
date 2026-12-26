-- Who came into a function (phase 4, slice 5d, TW-50, D-422). Expand only: one new table, apart from the replies.

SET lock_timeout = '5s';

-- CreateTable
CREATE TABLE "function_check_ins" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "function_id" UUID NOT NULL,
    "guest_id" UUID NOT NULL,
    "came_at" TIMESTAMPTZ(6) NOT NULL,
    "checked_in_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "function_check_ins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "function_check_ins_function_id_project_id_idx" ON "function_check_ins"("function_id", "project_id");

-- CreateIndex
CREATE INDEX "function_check_ins_guest_id_project_id_idx" ON "function_check_ins"("guest_id", "project_id");

-- CreateIndex
CREATE INDEX "function_check_ins_checked_in_by_idx" ON "function_check_ins"("checked_in_by");

-- AddForeignKey
ALTER TABLE "function_check_ins" ADD CONSTRAINT "function_check_ins_guest_id_project_id_fkey" FOREIGN KEY ("guest_id", "project_id") REFERENCES "guests"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "function_check_ins" ADD CONSTRAINT "function_check_ins_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "function_check_ins" ADD CONSTRAINT "function_check_ins_checked_in_by_fkey" FOREIGN KEY ("checked_in_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- A guest is in at a function once; taken back, they may come in again.
CREATE UNIQUE INDEX "function_check_ins_once_inside"
  ON "function_check_ins" ("function_id", "guest_id") WHERE "deleted_at" IS NULL;
