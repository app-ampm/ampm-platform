-- D-268: when the lead's owner was reminded of a planned call, so the reminder is sent once and the call
-- stays on the lead until someone logs how it went. The reminder used to clear next_follow_up_at itself.
ALTER TABLE "lead_activities" ADD COLUMN "follow_up_reminded_at" TIMESTAMPTZ(6);
