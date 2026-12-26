-- What a family has once its wedding is over (phase 4, slice 6d, CP-40, CP-41, D-428). Expand only: two new tables, the
-- address of its photos and film, and what each of the family told AMPM.

SET lock_timeout = '5s';

-- CreateTable
CREATE TABLE "wedding_galleries" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "url" VARCHAR(2048) NOT NULL,
    "note" VARCHAR(200),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "wedding_galleries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_feedback" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "submitted_by_user_id" UUID NOT NULL,
    "overall_rating" SMALLINT NOT NULL,
    "comments_text" VARCHAR(2000),
    "consent_to_publish" BOOLEAN NOT NULL DEFAULT false,
    "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "wedding_galleries_project_id_key" ON "wedding_galleries"("project_id");

-- CreateIndex
CREATE INDEX "client_feedback_submitted_by_user_id_idx" ON "client_feedback"("submitted_by_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "client_feedback_project_id_submitted_by_user_id_key" ON "client_feedback"("project_id", "submitted_by_user_id");

-- AddForeignKey
ALTER TABLE "wedding_galleries" ADD CONSTRAINT "wedding_galleries_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_feedback" ADD CONSTRAINT "client_feedback_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_feedback" ADD CONSTRAINT "client_feedback_submitted_by_user_id_fkey" FOREIGN KEY ("submitted_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- It is opened from the family's own page, so it can be nothing but a site's address.
ALTER TABLE "wedding_galleries" ADD CONSTRAINT "wedding_galleries_https" CHECK ("url" ~* '^https://');

ALTER TABLE "client_feedback" ADD CONSTRAINT "client_feedback_rating" CHECK ("overall_rating" BETWEEN 1 AND 5);
