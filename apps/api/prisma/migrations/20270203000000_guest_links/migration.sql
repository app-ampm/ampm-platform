-- The links guests answer from, a guest's short session, and whom the list does not know (phase 3 slice 2a, module J,
-- data-model §12, D-364). Expand only: three new tables, empty until AMPM switches the guest list on
-- (`feature.flags.guests`).

SET lock_timeout = '5s';

CREATE TYPE "guest_link_scope" AS ENUM ('household', 'side', 'wedding');
CREATE TYPE "guest_help_kind" AS ENUM ('match', 'new_link');
CREATE TYPE "guest_help_status" AS ENUM ('open', 'resolved', 'closed');

CREATE TABLE "rsvp_tokens" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "link_scope" "guest_link_scope" NOT NULL,
    "side" "guest_side",
    "family_group_id" UUID,
    "token_hash" VARCHAR(64) NOT NULL,
    "last_day" DATE,
    "access_count" INTEGER NOT NULL DEFAULT 0,
    "last_accessed_at" TIMESTAMPTZ(6),
    "revoked_at" TIMESTAMPTZ(6),
    "revoked_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "rsvp_tokens_pkey" PRIMARY KEY ("id"),
    -- A household exactly on a household's link, and a side exactly on a side's, which is the bride's or the groom's.
    CONSTRAINT "rsvp_tokens_household" CHECK (("link_scope" = 'household') = ("family_group_id" IS NOT NULL)),
    CONSTRAINT "rsvp_tokens_side" CHECK (("link_scope" = 'side') = ("side" IS NOT NULL)),
    CONSTRAINT "rsvp_tokens_one_side" CHECK ("side" IS NULL OR "side" IN ('bride', 'groom'))
);

CREATE TABLE "guest_sessions" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "rsvp_token_id" UUID NOT NULL,
    "family_group_id" UUID NOT NULL,
    "session_token_hash" VARCHAR(64) NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(6) NOT NULL,
    "confirmed_at" TIMESTAMPTZ(6),
    "ended_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "guest_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "guest_support_requests" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "request_type" "guest_help_kind" NOT NULL,
    "status" "guest_help_status" NOT NULL DEFAULT 'open',
    "rsvp_token_id" UUID NOT NULL,
    "claimed_name" VARCHAR(120) NOT NULL,
    "claimed_phone" VARCHAR(32) NOT NULL,
    "times_asked" INTEGER NOT NULL DEFAULT 1,
    "family_group_id" UUID,
    "resolved_at" TIMESTAMPTZ(6),
    "resolved_by" UUID,
    "resolution_text" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "guest_support_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "guest_support_requests_settled" CHECK (("status" = 'open') = ("resolved_at" IS NULL)),
    CONSTRAINT "guest_support_requests_household" CHECK (("status" = 'resolved') = ("family_group_id" IS NOT NULL)),
    CONSTRAINT "guest_support_requests_why" CHECK (("status" = 'closed') = ("resolution_text" IS NOT NULL))
);
CREATE UNIQUE INDEX "rsvp_tokens_token_hash_key" ON "rsvp_tokens"("token_hash");
CREATE INDEX "rsvp_tokens_project_id_link_scope_idx" ON "rsvp_tokens"("project_id", "link_scope");
CREATE INDEX "rsvp_tokens_family_group_id_project_id_idx" ON "rsvp_tokens"("family_group_id", "project_id");
CREATE INDEX "rsvp_tokens_deleted_at_idx" ON "rsvp_tokens"("deleted_at");
CREATE UNIQUE INDEX "rsvp_tokens_id_project_id_key" ON "rsvp_tokens"("id", "project_id");
-- One link at a time that is not stopped, for each household, each side and the whole wedding.
CREATE UNIQUE INDEX "rsvp_tokens_one_per_household" ON "rsvp_tokens"("family_group_id") WHERE "link_scope" = 'household' AND "revoked_at" IS NULL AND "deleted_at" IS NULL;
CREATE UNIQUE INDEX "rsvp_tokens_one_per_side" ON "rsvp_tokens"("project_id", "side") WHERE "link_scope" = 'side' AND "revoked_at" IS NULL AND "deleted_at" IS NULL;
CREATE UNIQUE INDEX "rsvp_tokens_one_per_wedding" ON "rsvp_tokens"("project_id") WHERE "link_scope" = 'wedding' AND "revoked_at" IS NULL AND "deleted_at" IS NULL;

CREATE UNIQUE INDEX "guest_sessions_session_token_hash_key" ON "guest_sessions"("session_token_hash");
CREATE INDEX "guest_sessions_rsvp_token_id_project_id_idx" ON "guest_sessions"("rsvp_token_id", "project_id");
CREATE INDEX "guest_sessions_family_group_id_project_id_idx" ON "guest_sessions"("family_group_id", "project_id");
CREATE INDEX "guest_sessions_deleted_at_idx" ON "guest_sessions"("deleted_at");

CREATE INDEX "guest_support_requests_project_id_status_created_at_idx" ON "guest_support_requests"("project_id", "status", "created_at");
CREATE INDEX "guest_support_requests_project_id_claimed_phone_idx" ON "guest_support_requests"("project_id", "claimed_phone");
CREATE INDEX "guest_support_requests_rsvp_token_id_project_id_idx" ON "guest_support_requests"("rsvp_token_id", "project_id");
CREATE INDEX "guest_support_requests_family_group_id_project_id_idx" ON "guest_support_requests"("family_group_id", "project_id");
CREATE INDEX "guest_support_requests_deleted_at_idx" ON "guest_support_requests"("deleted_at");
ALTER TABLE "rsvp_tokens" ADD CONSTRAINT "rsvp_tokens_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rsvp_tokens" ADD CONSTRAINT "rsvp_tokens_family_group_id_project_id_fkey" FOREIGN KEY ("family_group_id", "project_id") REFERENCES "family_groups"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "guest_sessions" ADD CONSTRAINT "guest_sessions_rsvp_token_id_project_id_fkey" FOREIGN KEY ("rsvp_token_id", "project_id") REFERENCES "rsvp_tokens"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "guest_sessions" ADD CONSTRAINT "guest_sessions_family_group_id_project_id_fkey" FOREIGN KEY ("family_group_id", "project_id") REFERENCES "family_groups"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "guest_support_requests" ADD CONSTRAINT "guest_support_requests_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "guest_support_requests" ADD CONSTRAINT "guest_support_requests_rsvp_token_id_project_id_fkey" FOREIGN KEY ("rsvp_token_id", "project_id") REFERENCES "rsvp_tokens"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "guest_support_requests" ADD CONSTRAINT "guest_support_requests_family_group_id_project_id_fkey" FOREIGN KEY ("family_group_id", "project_id") REFERENCES "family_groups"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
