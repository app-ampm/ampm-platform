-- Since when a room's guests are there, and when they left (phase 4, slice 5e, TW-55, TW-56, D-423). Expand only: two
-- new columns, empty on every row. No room was checked in before this.

SET lock_timeout = '5s';

-- AlterTable
ALTER TABLE "room_allocations" ADD COLUMN     "checked_in_at" TIMESTAMPTZ(6),
ADD COLUMN     "checked_out_at" TIMESTAMPTZ(6);


-- A room has the time of its check-in exactly while its guests are there or have left, and that of its check-out
-- exactly once they have.
ALTER TABLE "room_allocations"
  ADD CONSTRAINT "room_allocations_check_in_time" CHECK (
    ("checked_in_at" IS NOT NULL) = ("status" IN ('checked_in', 'checked_out'))
  ) NOT VALID;
ALTER TABLE "room_allocations" VALIDATE CONSTRAINT "room_allocations_check_in_time";
ALTER TABLE "room_allocations"
  ADD CONSTRAINT "room_allocations_check_out_time" CHECK (
    ("checked_out_at" IS NOT NULL) = ("status" = 'checked_out')
    AND ("checked_out_at" IS NULL OR "checked_out_at" >= "checked_in_at")
  ) NOT VALID;
ALTER TABLE "room_allocations" VALIDATE CONSTRAINT "room_allocations_check_out_time";
