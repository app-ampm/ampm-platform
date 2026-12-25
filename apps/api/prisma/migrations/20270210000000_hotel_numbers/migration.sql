-- The numbers a hotel or a caterer was given for a function (phase 3 slice 4d, module L, data-model §14, D-381).
-- Expand only: one new table, empty until AMPM switches the guest list on (`feature.flags.guests`). A row is what was
-- told on that day and is never changed; new numbers are a new row. How many come stays counted from the answers.

SET lock_timeout = '5s';

CREATE TABLE "menu_headcounts" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "function_id" UUID NOT NULL,
    "guaranteed_count" INTEGER NOT NULL,
    "veg" INTEGER NOT NULL,
    "non_veg" INTEGER NOT NULL,
    "jain" INTEGER NOT NULL,
    "vegan" INTEGER NOT NULL,
    "eggetarian" INTEGER NOT NULL,
    "other_food" INTEGER NOT NULL,
    "food_unknown" INTEGER NOT NULL,
    "children" INTEGER NOT NULL,
    "infants" INTEGER NOT NULL,
    "given_to" VARCHAR(120) NOT NULL,
    "given_at" TIMESTAMPTZ(6) NOT NULL,
    "given_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "menu_headcounts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "menu_headcounts_none_below_zero" CHECK (
        LEAST("veg", "non_veg", "jain", "vegan", "eggetarian", "other_food", "food_unknown", "children", "infants") >= 0
    ),
    -- Everybody eats something, or has not been asked what: the guests are never another number than their plates.
    CONSTRAINT "menu_headcounts_sum" CHECK (
        "guaranteed_count" = "veg" + "non_veg" + "jain" + "vegan" + "eggetarian" + "other_food" + "food_unknown"
    ),
    CONSTRAINT "menu_headcounts_small_ones" CHECK ("children" + "infants" <= "guaranteed_count")
);

CREATE INDEX "menu_headcounts_function_id_project_id_given_at_idx" ON "menu_headcounts"("function_id", "project_id", "given_at");
CREATE INDEX "menu_headcounts_project_id_idx" ON "menu_headcounts"("project_id");
CREATE INDEX "menu_headcounts_given_by_idx" ON "menu_headcounts"("given_by");
CREATE INDEX "menu_headcounts_deleted_at_idx" ON "menu_headcounts"("deleted_at");

ALTER TABLE "menu_headcounts" ADD CONSTRAINT "menu_headcounts_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "menu_headcounts" ADD CONSTRAINT "menu_headcounts_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "menu_headcounts" ADD CONSTRAINT "menu_headcounts_given_by_fkey" FOREIGN KEY ("given_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
