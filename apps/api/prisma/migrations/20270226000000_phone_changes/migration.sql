-- What became of each change somebody made on their phone without a signal (phase 4 slice 4b, AC-33.2, AC-33.3, D-413).
-- Expand only: one new table.

SET lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "phone_change_outcome" AS ENUM ('applied', 'clashed', 'refused');

-- CreateTable
CREATE TABLE "phone_changes" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" VARCHAR(40) NOT NULL,
    "record_id" UUID NOT NULL,
    "happened_at" TIMESTAMPTZ(6) NOT NULL,
    "outcome" "phone_change_outcome" NOT NULL,
    "stands" VARCHAR(255),
    "message" TEXT,
    "request" JSONB,
    "looked_at" TIMESTAMPTZ(6),
    "looked_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "phone_changes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "phone_changes_project_id_outcome_idx" ON "phone_changes"("project_id", "outcome");

-- CreateIndex
CREATE INDEX "phone_changes_user_id_idx" ON "phone_changes"("user_id");

-- CreateIndex
CREATE INDEX "phone_changes_looked_by_idx" ON "phone_changes"("looked_by");

-- AddForeignKey
ALTER TABLE "phone_changes" ADD CONSTRAINT "phone_changes_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phone_changes" ADD CONSTRAINT "phone_changes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phone_changes" ADD CONSTRAINT "phone_changes_looked_by_fkey" FOREIGN KEY ("looked_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- What was sent is kept exactly where it was not taken.
ALTER TABLE "phone_changes"
    ADD CONSTRAINT "phone_changes_request" CHECK (("outcome" = 'applied') = ("request" IS NULL));
