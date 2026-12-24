-- Large changes of a wedding and who looks at them again (phase 2 slice 3f, data-model §9, D-327). Expand only: a
-- new table, and new columns that may be null on tables that come with this phase and hold a handful of rows, so
-- their indexes are built at once and the lines' agreed amounts are copied in one go.

SET lock_timeout = '5s';

CREATE TYPE "wedding_change_kind" AS ENUM (
    'wedding_dates', 'main_hotel', 'function_date', 'function_venue', 'budget_line', 'budget_total', 'client_request'
);

-- What the team last planned around. Every amount agreed to so far has been.
ALTER TABLE "budget_lines" ADD COLUMN "reviewed_amount" DECIMAL(14,2);
UPDATE "budget_lines" SET "reviewed_amount" = "approved_amount" WHERE "approved_amount" IS NOT NULL;

ALTER TABLE "client_requests"
    ADD COLUMN "budget_line_id" UUID,
    ADD COLUMN "cost_amount" DECIMAL(14,2),
    ADD CONSTRAINT "client_requests_cost_on_a_line" CHECK (("budget_line_id" IS NULL) = ("cost_amount" IS NULL)),
    ADD CONSTRAINT "client_requests_cost_of_a_change" CHECK (
        "cost_amount" IS NULL OR ("request_type" = 'change_request' AND "cost_amount" <> 0)
    );

CREATE UNIQUE INDEX "client_requests_id_project_id_key" ON "client_requests"("id", "project_id");
CREATE INDEX "client_requests_budget_line_id_project_id_idx" ON "client_requests"("budget_line_id", "project_id");
ALTER TABLE "client_requests" ADD CONSTRAINT "client_requests_budget_line_id_project_id_fkey" FOREIGN KEY ("budget_line_id", "project_id") REFERENCES "budget_lines"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "wedding_changes" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "kind" "wedding_change_kind" NOT NULL,
    "function_id" UUID,
    "budget_line_id" UUID,
    "client_request_id" UUID,
    "facts_json" JSONB NOT NULL,
    "changed_by_user_id" UUID NOT NULL,
    "given_out_at" TIMESTAMPTZ(6),
    "withdrawn_at" TIMESTAMPTZ(6),
    "agreed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "wedding_changes_pkey" PRIMARY KEY ("id"),
    -- A family's own change names the line it falls on beside the request.
    CONSTRAINT "wedding_changes_about_its_kind" CHECK (
        ("function_id" IS NOT NULL) = ("kind" IN ('function_date', 'function_venue'))
        AND ("budget_line_id" IS NOT NULL) = ("kind" IN ('budget_line', 'client_request'))
        AND ("client_request_id" IS NOT NULL) = ("kind" = 'client_request')
    ),
    CONSTRAINT "wedding_changes_agreed_after_asked" CHECK ("agreed_at" IS NULL OR "kind" = 'client_request')
);

CREATE UNIQUE INDEX "wedding_changes_id_project_id_key" ON "wedding_changes"("id", "project_id");
CREATE INDEX "wedding_changes_project_id_kind_idx" ON "wedding_changes"("project_id", "kind");
CREATE INDEX "wedding_changes_function_id_project_id_idx" ON "wedding_changes"("function_id", "project_id");
CREATE INDEX "wedding_changes_budget_line_id_project_id_idx" ON "wedding_changes"("budget_line_id", "project_id");
CREATE INDEX "wedding_changes_client_request_id_project_id_idx" ON "wedding_changes"("client_request_id", "project_id");
CREATE INDEX "wedding_changes_changed_by_user_id_idx" ON "wedding_changes"("changed_by_user_id");
CREATE INDEX "wedding_changes_deleted_at_idx" ON "wedding_changes"("deleted_at");
-- What the job that gives the tasks out has still to do; empty nearly always.
CREATE INDEX "wedding_changes_to_give_out" ON "wedding_changes"("created_at")
    WHERE "given_out_at" IS NULL AND "withdrawn_at" IS NULL AND "deleted_at" IS NULL;

ALTER TABLE "wedding_changes" ADD CONSTRAINT "wedding_changes_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wedding_changes" ADD CONSTRAINT "wedding_changes_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wedding_changes" ADD CONSTRAINT "wedding_changes_budget_line_id_project_id_fkey" FOREIGN KEY ("budget_line_id", "project_id") REFERENCES "budget_lines"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wedding_changes" ADD CONSTRAINT "wedding_changes_client_request_id_project_id_fkey" FOREIGN KEY ("client_request_id", "project_id") REFERENCES "client_requests"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wedding_changes" ADD CONSTRAINT "wedding_changes_changed_by_user_id_fkey" FOREIGN KEY ("changed_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "tasks"
    ADD COLUMN "change_id" UUID,
    -- MATCH SIMPLE lets a pair with a null through, so a change without its wedding is refused here.
    ADD CONSTRAINT "tasks_change_has_its_wedding" CHECK ("change_id" IS NULL OR "project_id" IS NOT NULL);
CREATE INDEX "tasks_change_id_project_id_idx" ON "tasks"("change_id", "project_id");
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_change_id_project_id_fkey" FOREIGN KEY ("change_id", "project_id") REFERENCES "wedding_changes"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
