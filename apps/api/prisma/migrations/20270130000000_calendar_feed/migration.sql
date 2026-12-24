-- A person's private link to their own calendar (TW-02, D-341): kept with the tokens of sign-in, by its hash alone.
ALTER TYPE "AuthTokenPurpose" ADD VALUE 'calendar_feed';

-- A phone asks by its token many times a day, where a token of sign-in is looked up once.
CREATE INDEX "auth_tokens_token_hash_idx" ON "auth_tokens"("token_hash");
