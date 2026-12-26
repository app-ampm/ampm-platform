-- A guest whose details were taken off for good (phase 3 slice 7c, module J, AC-27.2, D-394). Expand only: four columns
-- that nothing holds yet.

SET lock_timeout = '5s';

ALTER TABLE "family_groups" ADD COLUMN "erased_at" TIMESTAMPTZ(6);
ALTER TABLE "guests" ADD COLUMN "erased_at" TIMESTAMPTZ(6);
ALTER TABLE "identity_documents" ADD COLUMN "erased_at" TIMESTAMPTZ(6);
ALTER TABLE "identity_documents" ADD COLUMN "deletion_approved_by" UUID;

-- What the word means: nothing that says who they were is left. Their answers stay, so that the numbers do.
ALTER TABLE "guests" ADD CONSTRAINT "guests_erased_holds_nothing" CHECK (
    "erased_at" IS NULL OR (
        "deleted_at" IS NOT NULL
        AND "first_name" = 'Erased'
        AND num_nonnulls(
            "salutation", "last_name", "relation_to_couple", "age", "email", "phone", "whatsapp_number", "city",
            "country", "allergies_text", "accessibility_needs", "special_requests", "internal_notes"
        ) = 0
    )
) NOT VALID;
ALTER TABLE "guests" VALIDATE CONSTRAINT "guests_erased_holds_nothing";

ALTER TABLE "family_groups" ADD CONSTRAINT "family_groups_erased_holds_nothing" CHECK (
    "erased_at" IS NULL OR (
        "deleted_at" IS NOT NULL
        AND "name" = 'Erased'
        AND num_nonnulls("tier", "invited_by_contact_id", "whatsapp_opt_in_at", "internal_notes") = 0
    )
) NOT VALID;
ALTER TABLE "family_groups" VALIDATE CONSTRAINT "family_groups_erased_holds_nothing";

-- No identity document goes without somebody's yes, and one that went has no file (Q8, Q17).
ALTER TABLE "identity_documents" ADD CONSTRAINT "identity_documents_erased_on_a_yes" CHECK (
    ("erased_at" IS NULL) = ("deletion_approved_by" IS NULL)
    AND (
        "erased_at" IS NULL
        OR (
            "deleted_at" IS NOT NULL
            AND "masked_reference" = 'XXXX'
            AND num_nonnulls("file_document_id", "issuing_country", "expiry_date") = 0
        )
    )
) NOT VALID;
ALTER TABLE "identity_documents" VALIDATE CONSTRAINT "identity_documents_erased_on_a_yes";
