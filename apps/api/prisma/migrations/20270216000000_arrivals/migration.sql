-- The day the guests come (phase 3 slice 6e, module K, data-model §13, D-390). Expand only: three columns that are empty
-- until somebody marks a journey late or says that its people are here.

SET lock_timeout = '5s';

ALTER TABLE "travel_segments"
    ADD COLUMN "late_minutes" SMALLINT,
    ADD COLUMN "arrived_at" TIMESTAMPTZ(6),
    ADD COLUMN "arrived_by" UUID;

-- As the contract has it: at most two hours early, and late by less than a day. Nothing is late that has no time.
ALTER TABLE "travel_segments" ADD CONSTRAINT "travel_segments_late_minutes_check"
    CHECK ("late_minutes" IS NULL OR ("travel_time" IS NOT NULL AND "late_minutes" <> 0 AND "late_minutes" BETWEEN -120 AND 1319));

-- Only those who come are here; one that was called off brought nobody.
ALTER TABLE "travel_segments" ADD CONSTRAINT "travel_segments_arrived_at_check"
    CHECK ("arrived_at" IS NULL OR ("direction" = 'arrival' AND "status" = 'planned'));

ALTER TABLE "travel_segments" ADD CONSTRAINT "travel_segments_arrived_by_check"
    CHECK ("arrived_by" IS NULL OR "arrived_at" IS NOT NULL);
