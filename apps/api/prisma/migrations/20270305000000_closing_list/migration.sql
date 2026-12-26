-- The closing list of a wedding (phase 4 slice 6c, D-427): its items are the ones that have a key, each once on a list.
-- A wedding is closed for good, so leave to close it with an item still open has no time at which it ends; leave to go
-- live without one of a function's checks still has one.

SET lock_timeout = '5s';

ALTER TABLE "checklist_items"
    DROP CONSTRAINT "checklist_items_exception_whole",
    ADD CONSTRAINT "checklist_items_exception_whole" CHECK (num_nonnulls("exception_status", "exception_reason", "exception_cover", "exception_asked_at") IN (0, 4)),
    ADD CONSTRAINT "checklist_items_exception_until" CHECK (("exception_until" IS NOT NULL) = ("exception_status" IS NOT NULL AND "item_key" IS NULL));

CREATE UNIQUE INDEX "checklist_items_one_per_key" ON "checklist_items"("checklist_id", "item_key") WHERE "item_key" IS NOT NULL AND "deleted_at" IS NULL;
