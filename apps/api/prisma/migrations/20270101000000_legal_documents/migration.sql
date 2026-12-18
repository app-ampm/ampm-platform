-- D-242: the legal texts (privacy notice, terms, refund page) the Super Admin writes and publishes.
CREATE TYPE "legal_document_kind" AS ENUM ('privacy', 'terms', 'refunds');

CREATE TYPE "legal_document_status" AS ENUM ('draft', 'published');

CREATE TABLE "legal_documents" (
    "id" UUID NOT NULL,
    "kind" "legal_document_kind" NOT NULL,
    "version" VARCHAR(32) NOT NULL,
    "body" TEXT NOT NULL,
    "status" "legal_document_status" NOT NULL DEFAULT 'draft',
    "created_by" UUID NOT NULL,
    "published_by" UUID,
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "legal_documents_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "legal_documents_kind_version_key" ON "legal_documents"("kind", "version");

CREATE INDEX "legal_documents_kind_status_published_at_idx" ON "legal_documents"("kind", "status", "published_at");

-- One draft per kind at a time; Prisma cannot express a partial unique.
CREATE UNIQUE INDEX "legal_documents_one_draft_key" ON "legal_documents"("kind") WHERE "status" = 'draft';

ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_published_by_fkey" FOREIGN KEY ("published_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
