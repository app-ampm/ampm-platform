-- A client's WhatsApp opt-in and the version of the notice they agreed to (U-10, D-211).
ALTER TABLE "users" ADD COLUMN "whatsapp_opt_in_at" TIMESTAMPTZ(6);
ALTER TABLE "users" ADD COLUMN "whatsapp_consent_version" VARCHAR(64);
