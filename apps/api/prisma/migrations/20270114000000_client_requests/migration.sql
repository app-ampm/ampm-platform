-- Client requests (phase 2 slice 2d, data-model §11, D-320). Expand only: one new table. What was said about a
-- request is in `comments`, whose entity_type already has `client_request`.

SET lock_timeout = '5s';

CREATE TYPE "client_request_type" AS ENUM ('question', 'change_request', 'support');
CREATE TYPE "client_request_status" AS ENUM (
    'submitted', 'under_review', 'clarification_requested', 'answered', 'accepted', 'rejected', 'implemented',
    'closed', 'withdrawn'
);
CREATE TYPE "client_request_topic" AS ENUM ('hotel', 'guests', 'money');
CREATE TYPE "client_request_outcome" AS ENUM ('answered', 'accepted', 'rejected');

CREATE TABLE "client_requests" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "request_type" "client_request_type" NOT NULL,
    "topic" "client_request_topic",
    "function_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "description" VARCHAR(5000) NOT NULL,
    "requested_by_user_id" UUID NOT NULL,
    "assigned_user_id" UUID,
    "status" "client_request_status" NOT NULL DEFAULT 'submitted',
    "status_since" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "outcome" "client_request_outcome",
    "responded_by" UUID,
    "responded_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "client_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "client_requests_number_from_one" CHECK ("number" > 0),
    CONSTRAINT "client_requests_about_one_thing" CHECK ("topic" IS NULL OR "function_id" IS NULL),
    -- Whatever AMPM has started on, somebody has.
    CONSTRAINT "client_requests_taken_by_someone" CHECK (
        "status" IN ('submitted', 'withdrawn') OR "assigned_user_id" IS NOT NULL
    ),
    CONSTRAINT "client_requests_outcome_of_its_status" CHECK (
        CASE
            WHEN "status" IN ('answered', 'accepted', 'rejected') THEN "outcome"::text = "status"::text
            WHEN "status" = 'implemented' THEN "outcome" = 'accepted'
            WHEN "status" = 'closed' THEN "outcome" IS NOT NULL
            ELSE "outcome" IS NULL
        END IS TRUE
    ),
    CONSTRAINT "client_requests_answered_by_someone" CHECK (
        ("outcome" IS NULL) = ("responded_by" IS NULL) AND ("outcome" IS NULL) = ("responded_at" IS NULL)
    )
);

CREATE UNIQUE INDEX "client_requests_project_id_number_key" ON "client_requests"("project_id", "number");
CREATE INDEX "client_requests_project_id_status_idx" ON "client_requests"("project_id", "status");
CREATE INDEX "client_requests_assigned_user_id_status_idx" ON "client_requests"("assigned_user_id", "status");
CREATE INDEX "client_requests_status_topic_idx" ON "client_requests"("status", "topic");
CREATE INDEX "client_requests_function_id_project_id_idx" ON "client_requests"("function_id", "project_id");
CREATE INDEX "client_requests_requested_by_user_id_idx" ON "client_requests"("requested_by_user_id");
CREATE INDEX "client_requests_responded_by_idx" ON "client_requests"("responded_by");
CREATE INDEX "client_requests_deleted_at_idx" ON "client_requests"("deleted_at");

ALTER TABLE "client_requests" ADD CONSTRAINT "client_requests_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "client_requests" ADD CONSTRAINT "client_requests_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "client_requests" ADD CONSTRAINT "client_requests_requested_by_user_id_fkey" FOREIGN KEY ("requested_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "client_requests" ADD CONSTRAINT "client_requests_assigned_user_id_fkey" FOREIGN KEY ("assigned_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "client_requests" ADD CONSTRAINT "client_requests_responded_by_fkey" FOREIGN KEY ("responded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
