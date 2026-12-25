-- An invitation on its way to the guests: the batches the team sends, and each household's message (phase 3 slice 3a,
-- module J, data-model §12, D-372). Expand only: two new tables and one nullable column, all empty until AMPM switches
-- the guest list on (`feature.flags.guests`).

SET lock_timeout = '5s';

CREATE TYPE "guest_message_channel" AS ENUM ('email', 'whatsapp');
CREATE TYPE "guest_message_status" AS ENUM ('waiting', 'sending', 'by_hand', 'sent', 'delivered', 'failed', 'cancelled');
CREATE TYPE "guest_message_reason" AS ENUM ('no_address', 'refused', 'bounced', 'gave_up', 'wrong_number', 'answered', 'left_list', 'words_changed', 'called_off');

-- When a household said yes to messages on WhatsApp (U-10).
ALTER TABLE "family_groups" ADD COLUMN "whatsapp_opt_in_at" TIMESTAMPTZ(6);

CREATE TABLE "invitation_batches" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "invitation_version_id" UUID NOT NULL,
    "channel" "guest_message_channel" NOT NULL,
    "side" "guest_side",
    "language" "household_language",
    "unanswered_only" BOOLEAN NOT NULL DEFAULT false,
    "others_read" "guest_side",
    "send_at" TIMESTAMPTZ(6) NOT NULL,
    "asked_by" UUID,
    "cancelled_at" TIMESTAMPTZ(6),
    "cancelled_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "invitation_batches_pkey" PRIMARY KEY ("id"),
    -- A household of both sides, or of neither, reads the bride's words or the groom's.
    CONSTRAINT "invitation_batches_others_read" CHECK ("others_read" IS NULL OR "others_read" IN ('bride', 'groom'))
);

CREATE TABLE "invitation_recipients" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "batch_id" UUID NOT NULL,
    "family_group_id" UUID NOT NULL,
    "guest_id" UUID,
    "channel" "guest_message_channel" NOT NULL,
    "status" "guest_message_status" NOT NULL DEFAULT 'waiting',
    "reason" "guest_message_reason",
    "rsvp_token_id" UUID,
    "handed_at" TIMESTAMPTZ(6),
    "sent_at" TIMESTAMPTZ(6),
    "sent_by" UUID,
    "delivered_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "invitation_recipients_pkey" PRIMARY KEY ("id"),
    -- Why, exactly when it failed or was not sent; when, once it went; and when it arrived, exactly when it did.
    CONSTRAINT "invitation_recipients_why" CHECK (("status" IN ('failed', 'cancelled')) = ("reason" IS NOT NULL)),
    CONSTRAINT "invitation_recipients_sent" CHECK ("status" NOT IN ('sent', 'delivered') OR "sent_at" IS NOT NULL),
    CONSTRAINT "invitation_recipients_arrived" CHECK ("status" <> 'delivered' OR "delivered_at" IS NOT NULL),
    -- What somebody sends by hand goes by WhatsApp.
    CONSTRAINT "invitation_recipients_by_hand" CHECK (("status" <> 'by_hand' AND "sent_by" IS NULL) OR "channel" = 'whatsapp')
);

CREATE INDEX "invitation_batches_project_id_invitation_id_idx" ON "invitation_batches"("project_id", "invitation_id");
CREATE INDEX "invitation_batches_invitation_id_idx" ON "invitation_batches"("invitation_id");
CREATE INDEX "invitation_batches_invitation_version_id_idx" ON "invitation_batches"("invitation_version_id");
CREATE INDEX "invitation_batches_send_at_idx" ON "invitation_batches"("send_at");
CREATE INDEX "invitation_batches_asked_by_idx" ON "invitation_batches"("asked_by");
CREATE INDEX "invitation_batches_deleted_at_idx" ON "invitation_batches"("deleted_at");
CREATE UNIQUE INDEX "invitation_batches_id_project_id_key" ON "invitation_batches"("id", "project_id");

CREATE INDEX "invitation_recipients_batch_id_project_id_idx" ON "invitation_recipients"("batch_id", "project_id");
CREATE INDEX "invitation_recipients_family_group_id_project_id_idx" ON "invitation_recipients"("family_group_id", "project_id");
CREATE INDEX "invitation_recipients_guest_id_project_id_idx" ON "invitation_recipients"("guest_id", "project_id");
CREATE INDEX "invitation_recipients_rsvp_token_id_project_id_idx" ON "invitation_recipients"("rsvp_token_id", "project_id");
CREATE INDEX "invitation_recipients_sent_by_idx" ON "invitation_recipients"("sent_by");
CREATE INDEX "invitation_recipients_deleted_at_idx" ON "invitation_recipients"("deleted_at");
CREATE UNIQUE INDEX "invitation_recipients_batch_id_family_group_id_key" ON "invitation_recipients"("batch_id", "family_group_id");
-- The messages still to go, which the sending reads every minute.
CREATE INDEX "invitation_recipients_to_go" ON "invitation_recipients"("batch_id") WHERE "status" IN ('waiting', 'sending');

ALTER TABLE "invitation_batches" ADD CONSTRAINT "invitation_batches_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitation_batches" ADD CONSTRAINT "invitation_batches_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitation_batches" ADD CONSTRAINT "invitation_batches_invitation_version_id_fkey" FOREIGN KEY ("invitation_version_id") REFERENCES "invitation_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitation_batches" ADD CONSTRAINT "invitation_batches_asked_by_fkey" FOREIGN KEY ("asked_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitation_recipients" ADD CONSTRAINT "invitation_recipients_batch_id_project_id_fkey" FOREIGN KEY ("batch_id", "project_id") REFERENCES "invitation_batches"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitation_recipients" ADD CONSTRAINT "invitation_recipients_family_group_id_project_id_fkey" FOREIGN KEY ("family_group_id", "project_id") REFERENCES "family_groups"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitation_recipients" ADD CONSTRAINT "invitation_recipients_guest_id_project_id_fkey" FOREIGN KEY ("guest_id", "project_id") REFERENCES "guests"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitation_recipients" ADD CONSTRAINT "invitation_recipients_rsvp_token_id_project_id_fkey" FOREIGN KEY ("rsvp_token_id", "project_id") REFERENCES "rsvp_tokens"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitation_recipients" ADD CONSTRAINT "invitation_recipients_sent_by_fkey" FOREIGN KEY ("sent_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
