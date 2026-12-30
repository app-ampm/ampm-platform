-- Leave to close a wedding with something open is for what was open when somebody asked (D-449): the column keeps which
-- things those were. Leave given before this knows of none, so it is asked for again where something is still open.
-- Expand only: the code before this one neither reads nor writes it, so an exception may be cleared without it.

SET lock_timeout = '5s';

ALTER TABLE "checklist_items"
    ADD COLUMN "exception_open" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
    ADD CONSTRAINT "checklist_items_exception_open" CHECK (cardinality("exception_open") = 0 OR "item_key" IS NOT NULL);
