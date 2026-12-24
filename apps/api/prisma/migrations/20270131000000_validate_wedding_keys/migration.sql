-- What phase 2 hung on phase 1's tables, checked for the rows that were there before it (D-347). D-304, D-324
-- and D-325 added these keys and one check NOT VALID, so that no old row could stop a deployment; production
-- was looked at on 24 December 2026 and holds no row any of them refuses.
-- No column and no row changes. VALIDATE reads a table once and lets it be read and written meanwhile; Prisma
-- applies this file one statement at a time, each committing on its own, and none waits more than 5 seconds.
-- The state is not expressible in schema.prisma, hence raw SQL.

SET lock_timeout = '5s';

ALTER TABLE "service_agreements" VALIDATE CONSTRAINT "service_agreements_project_id_fkey";
ALTER TABLE "saved_hotels" VALIDATE CONSTRAINT "saved_hotels_project_id_fkey";
ALTER TABLE "hotel_enquiries" VALIDATE CONSTRAINT "hotel_enquiries_project_id_fkey";
ALTER TABLE "booking_milestones" VALIDATE CONSTRAINT "booking_milestones_project_id_fkey";
ALTER TABLE "booking_milestones" VALIDATE CONSTRAINT "booking_milestones_contract_id_fkey";
ALTER TABLE "payments" VALIDATE CONSTRAINT "payments_project_id_fkey";
ALTER TABLE "payments" VALIDATE CONSTRAINT "payments_refund_of_payment_id_fkey";
ALTER TABLE "payments" VALIDATE CONSTRAINT "payments_refund_goes_out";

-- A developer's copy seeded before D-304 has people on the sample wedding, which its seed makes only after the
-- migrations. There the key is left as it is, and still checks every new row; production has no such row.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "project_members" m
    WHERE NOT EXISTS (SELECT 1 FROM "wedding_projects" w WHERE w."id" = m."project_id")
  ) THEN
    ALTER TABLE "project_members" VALIDATE CONSTRAINT "project_members_project_id_fkey";
  END IF;
END
$$;
