-- The cars of a wedding and who rides in them (phase 3 slice 6c, module K, data-model §13, D-388). Expand only: three new
-- tables, empty until AMPM switches the guest list on (`feature.flags.guests`).

SET lock_timeout = '5s';

CREATE TABLE "vehicles" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "seat_capacity" SMALLINT NOT NULL,
    "registration_number" VARCHAR(20),
    "driver_name" VARCHAR(80),
    "driver_phone" VARCHAR(20),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "vehicles_seat_capacity_check" CHECK ("seat_capacity" > 0)
);

CREATE TABLE "transfers" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "direction" "travel_direction" NOT NULL,
    "transfer_date" DATE NOT NULL,
    "transfer_time" TIME(0) NOT NULL,
    "duration_minutes" SMALLINT NOT NULL,
    "notes" VARCHAR(300),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "transfers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transfers_duration_minutes_check" CHECK ("duration_minutes" > 0)
);

CREATE TABLE "transfer_passengers" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "transfer_id" UUID NOT NULL,
    "guest_id" UUID NOT NULL,
    "planned_date" DATE,
    "planned_time" TIME(0),
    "change_told_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "transfer_passengers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "vehicles_id_project_id_key" ON "vehicles"("id", "project_id");

CREATE INDEX "vehicles_project_id_idx" ON "vehicles"("project_id");

CREATE INDEX "vehicles_deleted_at_idx" ON "vehicles"("deleted_at");

CREATE UNIQUE INDEX "transfers_id_project_id_key" ON "transfers"("id", "project_id");

CREATE INDEX "transfers_project_id_transfer_date_idx" ON "transfers"("project_id", "transfer_date");

CREATE INDEX "transfers_vehicle_id_project_id_idx" ON "transfers"("vehicle_id", "project_id");

CREATE INDEX "transfers_deleted_at_idx" ON "transfers"("deleted_at");

CREATE UNIQUE INDEX "transfer_passengers_transfer_id_guest_id_key" ON "transfer_passengers"("transfer_id", "guest_id");

CREATE INDEX "transfer_passengers_transfer_id_project_id_idx" ON "transfer_passengers"("transfer_id", "project_id");

CREATE INDEX "transfer_passengers_guest_id_project_id_idx" ON "transfer_passengers"("guest_id", "project_id");

CREATE INDEX "transfer_passengers_deleted_at_idx" ON "transfer_passengers"("deleted_at");

ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "transfers" ADD CONSTRAINT "transfers_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "transfers" ADD CONSTRAINT "transfers_vehicle_id_project_id_fkey" FOREIGN KEY ("vehicle_id", "project_id") REFERENCES "vehicles"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "transfer_passengers" ADD CONSTRAINT "transfer_passengers_transfer_id_project_id_fkey" FOREIGN KEY ("transfer_id", "project_id") REFERENCES "transfers"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "transfer_passengers" ADD CONSTRAINT "transfer_passengers_guest_id_project_id_fkey" FOREIGN KEY ("guest_id", "project_id") REFERENCES "guests"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
