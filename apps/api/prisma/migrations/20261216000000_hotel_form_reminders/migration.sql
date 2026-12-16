-- Slice 14a, refresh and reminders (D-201; plan §10.1). Expand-only: one new event type, written when a
-- reminder is emailed to a request's recipient, by staff or by the daily job.

-- AlterEnum
ALTER TYPE "HotelInfoRequestEventType" ADD VALUE 'reminder_sent';
