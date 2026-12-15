-- The hotel information form's staff review (docs/planning/hotel-information-form-plan.md §4.6 and §7.2,
-- Slice 8b): the read-only review's own history events, and the note a reviewer leaves when requesting
-- changes, which the hotel reads in the form. The review's status moves (claim, release, request changes,
-- reject, reopen) are already in permission-matrix §7; this file only records what they write.
-- - claimed / released: a reviewer took a submitted request up (submitted -> in_review) or handed it back.
-- - changes_requested: sent back to the hotel; the note is the column below, never the event's detail.
-- - rejected: closed with an internal reason (the reject_reason column, from Slice 7a's model).
-- - reopened: a merged request reopened (merged -> changes_requested), the only exit from merged.
-- - person_removed: a reviewer removed a contributor; the detail names the person id, no name or mobile.
-- Expand only: six enum values and one nullable column, no row changes. The previous API neither writes
-- the new values nor the new column, so it serves unchanged.
-- Locks, while the previous API still serves: Prisma 7 applies this file one statement at a time, each
-- committing on its own, and the SET below holds for every statement after it, so no statement waits more
-- than 5 seconds for its locks. ADD VALUE takes only the enum type's own lock, touching no table and
-- waiting on no row. ADD COLUMN of a nullable column with no default holds hotel_info_requests in ACCESS
-- EXCLUSIVE for an instant, writing no row. The file uses none of the new enum values, so it also runs by
-- hand as one transaction (PostgreSQL refuses a new enum value before its ALTER TYPE commits).

SET lock_timeout = '5s';

-- AlterEnum
ALTER TYPE "HotelInfoRequestEventType" ADD VALUE 'claimed';
ALTER TYPE "HotelInfoRequestEventType" ADD VALUE 'released';
ALTER TYPE "HotelInfoRequestEventType" ADD VALUE 'changes_requested';
ALTER TYPE "HotelInfoRequestEventType" ADD VALUE 'rejected';
ALTER TYPE "HotelInfoRequestEventType" ADD VALUE 'reopened';
ALTER TYPE "HotelInfoRequestEventType" ADD VALUE 'person_removed';

-- AlterTable
ALTER TABLE "hotel_info_requests" ADD COLUMN "changes_requested_note" TEXT;
