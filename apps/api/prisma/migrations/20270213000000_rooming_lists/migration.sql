-- The rooming lists a hotel was given (phase 3 slice 5d, module K, data-model §13, D-385). Expand only: one new table,
-- empty until AMPM switches the guest list on (`feature.flags.guests`). A list keeps which guest is in which room by
-- their ids, never by name, so that it holds nothing of a guest who is erased.

SET lock_timeout = '5s';

CREATE TABLE "rooming_lists" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "hotel_id" UUID NOT NULL,
    "rooms_json" JSONB NOT NULL,
    "room_count" INTEGER NOT NULL,
    "guest_count" INTEGER NOT NULL,
    "taken_at" TIMESTAMPTZ(6) NOT NULL,
    "taken_by" UUID NOT NULL,
    "given_to" VARCHAR(120),
    "given_at" TIMESTAMPTZ(6),
    "given_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "rooming_lists_pkey" PRIMARY KEY ("id"),
    -- A list has a room, and every room of it somebody in it.
    CONSTRAINT "rooming_lists_somebody" CHECK ("room_count" > 0 AND "guest_count" >= "room_count"),
    -- Given is given to somebody, at some time, by somebody.
    CONSTRAINT "rooming_lists_given_whole" CHECK (num_nonnulls("given_to", "given_at", "given_by") IN (0, 3))
);

CREATE INDEX "rooming_lists_project_id_hotel_id_taken_at_idx" ON "rooming_lists"("project_id", "hotel_id", "taken_at");
CREATE INDEX "rooming_lists_taken_by_idx" ON "rooming_lists"("taken_by");
CREATE INDEX "rooming_lists_given_by_idx" ON "rooming_lists"("given_by");
CREATE INDEX "rooming_lists_deleted_at_idx" ON "rooming_lists"("deleted_at");

ALTER TABLE "rooming_lists" ADD CONSTRAINT "rooming_lists_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rooming_lists" ADD CONSTRAINT "rooming_lists_project_id_hotel_id_fkey" FOREIGN KEY ("project_id", "hotel_id") REFERENCES "project_hotels"("project_id", "hotel_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rooming_lists" ADD CONSTRAINT "rooming_lists_taken_by_fkey" FOREIGN KEY ("taken_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rooming_lists" ADD CONSTRAINT "rooming_lists_given_by_fkey" FOREIGN KEY ("given_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
