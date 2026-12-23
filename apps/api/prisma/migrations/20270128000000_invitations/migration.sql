-- What a wedding's guests will be sent, version by version, up to the family's yes (phase 2 slice 5c, module J,
-- data-model §12, D-338). Expand only: two new tables, and a unique pair on `design_items` for the design an invitation
-- is drawn as. Nothing here names a guest; recipients and sending come with Phase 3.

SET lock_timeout = '5s';

CREATE TYPE "invitation_type" AS ENUM ('save_the_date', 'invitation', 'reminder', 'update');
CREATE TYPE "invitation_channel" AS ENUM ('whatsapp', 'email', 'sms', 'print');
CREATE TYPE "invitation_status" AS ENUM ('draft', 'review', 'approved', 'closed');
CREATE TYPE "invitation_version_status" AS ENUM ('draft', 'shared', 'revision_requested', 'approved', 'rejected', 'superseded', 'withdrawn');

CREATE UNIQUE INDEX "design_items_id_project_id_key" ON "design_items"("id", "project_id");

CREATE TABLE "invitations" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "invitation_type" "invitation_type" NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "design_item_id" UUID,
    "channels" "invitation_channel"[] NOT NULL,
    "status" "invitation_status" NOT NULL DEFAULT 'draft',
    "client_visible" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "invitations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "invitations_goes_out_some_way" CHECK (cardinality("channels") >= 1),
    -- One that was put away is not the family's to see; one they are deciding on, or agreed to, is.
    CONSTRAINT "invitations_seen_when_shown" CHECK (
        CASE "status"
            WHEN 'closed' THEN NOT "client_visible"
            WHEN 'review' THEN "client_visible"
            WHEN 'approved' THEN "client_visible"
            ELSE true
        END
    )
);

CREATE INDEX "invitations_project_id_status_idx" ON "invitations"("project_id", "status");
CREATE INDEX "invitations_design_item_id_project_id_idx" ON "invitations"("design_item_id", "project_id");
CREATE INDEX "invitations_deleted_at_idx" ON "invitations"("deleted_at");

ALTER TABLE "invitations" ADD CONSTRAINT "invitations_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_design_item_id_project_id_fkey" FOREIGN KEY ("design_item_id", "project_id") REFERENCES "design_items"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "invitation_versions" (
    "id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "summary" TEXT,
    -- One text for everyone, or one for each side.
    "message_text" TEXT,
    "message_text_bride" TEXT,
    "message_text_groom" TEXT,
    "status" "invitation_version_status" NOT NULL DEFAULT 'draft',
    "shared_at" TIMESTAMPTZ(6),
    "shared_by" UUID,
    "approval_id" UUID,
    "decided_at" TIMESTAMPTZ(6),
    "decided_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "invitation_versions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "invitation_versions_number_from_one" CHECK ("version_number" >= 1),
    -- A draft is the team's alone, and the only version that can be deleted; every other one was shared, by somebody,
    -- and asked about.
    CONSTRAINT "invitation_versions_shared_as_a_whole" CHECK (
        CASE WHEN "status" = 'draft'
            THEN num_nonnulls("shared_at", "shared_by", "approval_id") = 0
            ELSE num_nulls("shared_at", "shared_by", "approval_id") = 0 AND "deleted_at" IS NULL
        END
    ),
    -- The family's answer has its day and its person, and one that still waits has neither.
    CONSTRAINT "invitation_versions_answer_is_whole" CHECK (
        num_nonnulls("decided_at", "decided_by") IN (0, 2)
        AND CASE
            WHEN "status" IN ('approved', 'rejected', 'revision_requested') THEN "decided_at" IS NOT NULL
            WHEN "status" = 'superseded' THEN true
            ELSE "decided_at" IS NULL
        END
    ),
    -- The words are for everyone or for each side, never both, and are all there once the family is shown them.
    CONSTRAINT "invitation_versions_words_one_way" CHECK (
        "message_text" IS NULL OR num_nonnulls("message_text_bride", "message_text_groom") = 0
    ),
    CONSTRAINT "invitation_versions_words_are_whole" CHECK (
        "status" = 'draft' OR "message_text" IS NOT NULL
        OR num_nulls("message_text_bride", "message_text_groom") = 0
    )
);

CREATE UNIQUE INDEX "invitation_versions_approval_id_key" ON "invitation_versions"("approval_id");
-- A deleted draft gives its number back: the family never saw it.
CREATE UNIQUE INDEX "invitation_versions_number_key" ON "invitation_versions"("invitation_id", "version_number")
    WHERE "deleted_at" IS NULL;
-- One being worked on, one the family is deciding on and one they agreed to.
CREATE UNIQUE INDEX "invitation_versions_one_of_each_key" ON "invitation_versions"("invitation_id", "status")
    WHERE "deleted_at" IS NULL AND "status" IN ('draft', 'shared', 'approved');
CREATE INDEX "invitation_versions_invitation_id_idx" ON "invitation_versions"("invitation_id");
CREATE INDEX "invitation_versions_shared_by_idx" ON "invitation_versions"("shared_by");
CREATE INDEX "invitation_versions_decided_by_idx" ON "invitation_versions"("decided_by");
CREATE INDEX "invitation_versions_deleted_at_idx" ON "invitation_versions"("deleted_at");

ALTER TABLE "invitation_versions" ADD CONSTRAINT "invitation_versions_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitation_versions" ADD CONSTRAINT "invitation_versions_approval_id_fkey" FOREIGN KEY ("approval_id") REFERENCES "approvals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitation_versions" ADD CONSTRAINT "invitation_versions_shared_by_fkey" FOREIGN KEY ("shared_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitation_versions" ADD CONSTRAINT "invitation_versions_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
