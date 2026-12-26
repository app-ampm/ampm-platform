-- The moves of the wedding day (phase 4, slice 5a, D-419). Expand only: when a function really began and when it ended,
-- empty for every one there is, since none has gone live yet.

SET lock_timeout = '5s';

-- AlterTable
ALTER TABLE "functions" ADD COLUMN     "ended_at" TIMESTAMPTZ(6),
ADD COLUMN     "went_live_at" TIMESTAMPTZ(6);


-- CheckConstraint: a function that is going on or over has the moment it went live, and no other has one.
ALTER TABLE "functions" ADD CONSTRAINT "functions_live_has_its_moment"
  CHECK (("readiness_status" IN ('live', 'completed')) = ("went_live_at" IS NOT NULL));

-- CheckConstraint: one that is over has the moment it ended, never before it began, and no other has one.
ALTER TABLE "functions" ADD CONSTRAINT "functions_over_has_its_moment"
  CHECK (("readiness_status" = 'completed') = ("ended_at" IS NOT NULL));
ALTER TABLE "functions" ADD CONSTRAINT "functions_ends_after_it_began"
  CHECK ("ended_at" IS NULL OR "ended_at" >= "went_live_at");

-- CheckConstraint: only a confirmed function goes live, so one that is going on or over is never cancelled.
ALTER TABLE "functions" ADD CONSTRAINT "functions_live_is_confirmed"
  CHECK ("readiness_status" NOT IN ('live', 'completed') OR "status" = 'confirmed');
