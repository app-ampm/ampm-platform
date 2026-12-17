-- Module I comments (data-model.md §11), first used by the hotel-proposal thread (CP-10, W5 slice 5d, D-228).
CREATE TYPE "CommentEntityType" AS ENUM ('design_version', 'vendor_proposal', 'menu_version', 'client_request', 'task', 'incident', 'hotel_enquiry', 'hotel_proposal');

CREATE TABLE "comments" (
    "id" UUID NOT NULL,
    "entity_type" "CommentEntityType" NOT NULL,
    "entity_id" UUID NOT NULL,
    "author_user_id" UUID NOT NULL,
    "body" VARCHAR(10000) NOT NULL,
    "is_internal" BOOLEAN NOT NULL DEFAULT false,
    "parent_comment_id" UUID,
    "annotation_json" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id"),
    -- A comment's body is never blank (the API trims it; this keeps a direct write honest too).
    CONSTRAINT "comments_body_not_blank" CHECK (length(btrim("body")) > 0)
);

CREATE INDEX "comments_entity_type_entity_id_id_idx" ON "comments"("entity_type", "entity_id", "id");
CREATE INDEX "comments_deleted_at_idx" ON "comments"("deleted_at");

ALTER TABLE "comments" ADD CONSTRAINT "comments_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comments" ADD CONSTRAINT "comments_parent_comment_id_fkey" FOREIGN KEY ("parent_comment_id") REFERENCES "comments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
