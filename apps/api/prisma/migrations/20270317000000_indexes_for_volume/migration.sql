-- The indexes that counts, searches and the links between tables were missing (D-459): one that starts with the wedding on
-- every table that hangs on one, one on every column that points to another table, the unread notices and messages, and the
-- names people search by. The two indexes that go are replaced by better ones here; no answer depends on either.

-- Each statement stands by itself, so one that waited in vain for a table can be followed by the whole file again.
SET lock_timeout = '5s';

CREATE INDEX IF NOT EXISTS "comments_author_user_id_idx" ON "comments"("author_user_id");
CREATE INDEX IF NOT EXISTS "comments_parent_comment_id_idx" ON "comments"("parent_comment_id");
CREATE INDEX IF NOT EXISTS "conversations_hotel_enquiry_id_idx" ON "conversations"("hotel_enquiry_id");
CREATE INDEX IF NOT EXISTS "conversations_hotel_id_idx" ON "conversations"("hotel_id");
CREATE INDEX IF NOT EXISTS "email_suppressions_webhook_event_id_idx" ON "email_suppressions"("webhook_event_id");
CREATE INDEX IF NOT EXISTS "function_check_ins_project_id_idx" ON "function_check_ins"("project_id");
CREATE INDEX IF NOT EXISTS "guest_calls_project_id_idx" ON "guest_calls"("project_id");
CREATE INDEX IF NOT EXISTS "guest_function_attendance_project_id_idx" ON "guest_function_attendance"("project_id");
CREATE INDEX IF NOT EXISTS "guest_sessions_project_id_idx" ON "guest_sessions"("project_id");
CREATE INDEX IF NOT EXISTS "hotel_wedding_references_project_id_idx" ON "hotel_wedding_references"("project_id");
CREATE INDEX IF NOT EXISTS "import_jobs_created_by_idx" ON "import_jobs"("created_by");
CREATE INDEX IF NOT EXISTS "invitation_recipients_project_id_idx" ON "invitation_recipients"("project_id");
CREATE INDEX IF NOT EXISTS "legal_documents_created_by_idx" ON "legal_documents"("created_by");
CREATE INDEX IF NOT EXISTS "legal_documents_published_by_idx" ON "legal_documents"("published_by");
CREATE INDEX IF NOT EXISTS "messages_sender_id_idx" ON "messages"("sender_id");
CREATE INDEX IF NOT EXISTS "notifications_recipient_id_channel_status_idx" ON "notifications"("recipient_id", "channel", "status");
CREATE INDEX IF NOT EXISTS "room_allocation_occupants_project_id_idx" ON "room_allocation_occupants"("project_id");
CREATE INDEX IF NOT EXISTS "rsvp_responses_project_id_idx" ON "rsvp_responses"("project_id");
CREATE INDEX IF NOT EXISTS "transfer_passengers_project_id_idx" ON "transfer_passengers"("project_id");
CREATE INDEX IF NOT EXISTS "travel_segment_guests_project_id_idx" ON "travel_segment_guests"("project_id");
CREATE INDEX IF NOT EXISTS "vendor_deliverables_project_id_idx" ON "vendor_deliverables"("project_id");
CREATE INDEX IF NOT EXISTS "vendor_quotes_project_id_idx" ON "vendor_quotes"("project_id");
CREATE INDEX IF NOT EXISTS "wedding_archivings_asked_by_idx" ON "wedding_archivings"("asked_by");
CREATE INDEX IF NOT EXISTS "wedding_archivings_again_by_idx" ON "wedding_archivings"("again_by");
CREATE INDEX IF NOT EXISTS "wedding_archivings_refused_by_idx" ON "wedding_archivings"("refused_by");
CREATE INDEX IF NOT EXISTS "wedding_projects_archived_by_idx" ON "wedding_projects"("archived_by");

-- Unread messages alone: only a handful are, however long the conversations grow.
CREATE INDEX IF NOT EXISTS "messages_unread" ON "messages"("conversation_id", "sender_type") WHERE "read_at" IS NULL AND "deleted_at" IS NULL;

-- Any part of a name, an address or a number, as the search boxes of these lists take it.
CREATE INDEX IF NOT EXISTS "leads_searched" ON "leads" USING gin ("name" gin_trgm_ops, "email" gin_trgm_ops, "phone" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "client_accounts_searched" ON "client_accounts" USING gin ("name" gin_trgm_ops, "couple_names" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "vendors_searched" ON "vendors" USING gin ("name" gin_trgm_ops, "base_city" gin_trgm_ops);

DROP INDEX IF EXISTS "messages_conversation_id_sender_type_read_at_idx";
DROP INDEX IF EXISTS "notifications_recipient_type_recipient_id_status_idx";
