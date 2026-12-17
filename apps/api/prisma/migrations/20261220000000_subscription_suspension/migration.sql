-- Why and when staff suspended a subscription (W3 slice 3a, D-214). Expand only: two nullable columns,
-- cleared when the subscription resumes; the audit trail keeps every suspension.
ALTER TABLE "subscriptions" ADD COLUMN     "suspend_reason" VARCHAR(255),
ADD COLUMN     "suspended_at" TIMESTAMPTZ(6);
