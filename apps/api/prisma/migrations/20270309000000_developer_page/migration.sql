-- The Developer page (D-436, D-437): the keys of the providers, what was asked of the server's helper, and what it found.
-- Expand only: three tables of their own.

SET lock_timeout = '5s';

CREATE TABLE "provider_key_sets" (
    "id" UUID NOT NULL,
    "set_key" VARCHAR(32) NOT NULL,
    "sealed" TEXT NOT NULL,
    "shown_json" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID NOT NULL,

    CONSTRAINT "provider_key_sets_pkey" PRIMARY KEY ("id"),
    -- What is stored is sealed (secret-box.ts): a key can't be written here as it is by mistake.
    CONSTRAINT "provider_key_sets_sealed_check" CHECK ("sealed" LIKE 'v1.%')
);

CREATE UNIQUE INDEX "provider_key_sets_set_key_key" ON "provider_key_sets"("set_key");
CREATE INDEX "provider_key_sets_updated_by_idx" ON "provider_key_sets"("updated_by");

ALTER TABLE "provider_key_sets" ADD CONSTRAINT "provider_key_sets_updated_by_fkey"
    FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TYPE "update_job_kind" AS ENUM ('release', 'roll_back', 'app_update', 'app_build');
CREATE TYPE "update_job_status" AS ENUM ('waiting', 'running', 'done', 'failed');

CREATE TABLE "update_jobs" (
    "id" UUID NOT NULL,
    "kind" "update_job_kind" NOT NULL,
    "status" "update_job_status" NOT NULL DEFAULT 'waiting',
    "step" VARCHAR(32),
    "commit" VARCHAR(40),
    "message" VARCHAR(200),
    "platform" VARCHAR(16),
    "problem" VARCHAR(500),
    "log" TEXT,
    "requested_by" UUID NOT NULL,
    "started_at" TIMESTAMPTZ(6),
    "finished_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "update_jobs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "update_jobs_commit_check" CHECK ("commit" IS NULL OR "commit" ~ '^[0-9a-f]{40}$'),
    CONSTRAINT "update_jobs_platform_check" CHECK ("platform" IS NULL OR "platform" IN ('ios', 'android')),
    -- A release names its version, an update says what changed, and a new app is for one kind of phone.
    CONSTRAINT "update_jobs_kind_check" CHECK (
        CASE "kind"
            WHEN 'release' THEN "commit" IS NOT NULL
            WHEN 'app_update' THEN "commit" IS NOT NULL AND "message" IS NOT NULL
            WHEN 'app_build' THEN "commit" IS NOT NULL AND "platform" IS NOT NULL
            ELSE TRUE
        END
    ),
    CONSTRAINT "update_jobs_finished_check" CHECK (("status" IN ('done', 'failed')) = ("finished_at" IS NOT NULL)),
    CONSTRAINT "update_jobs_problem_check" CHECK (("status" = 'failed') = ("problem" IS NOT NULL))
);

CREATE INDEX "update_jobs_created_at_idx" ON "update_jobs"("created_at");
CREATE INDEX "update_jobs_requested_by_idx" ON "update_jobs"("requested_by");
-- One at a time: two would build over each other.
CREATE UNIQUE INDEX "update_jobs_one_open" ON "update_jobs"((TRUE)) WHERE "status" IN ('waiting', 'running');

ALTER TABLE "update_jobs" ADD CONSTRAINT "update_jobs_requested_by_fkey"
    FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "server_reports" (
    "id" UUID NOT NULL,
    "server_key" VARCHAR(32) NOT NULL,
    "report_json" JSONB,
    "reported_at" TIMESTAMPTZ(6),
    "seen_at" TIMESTAMPTZ(6),
    "asked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "server_reports_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "server_reports_server_key_key" ON "server_reports"("server_key");
