-- The history of what everybody did is only ever added to (AC-21.2): the database itself refuses to change or empty it,
-- whichever way the statement comes. A partition made later takes the trigger of its parent by itself.

SET lock_timeout = '5s';

CREATE FUNCTION "audit_events_append_only"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  -- When a person's own row goes, the foreign key takes their id off their events. Nothing else of one may change.
  IF TG_OP = 'UPDATE' AND pg_trigger_depth() > 1 THEN
    IF NEW."actor_user_id" IS NULL
      AND to_jsonb(NEW) - 'actor_user_id' = to_jsonb(OLD) - 'actor_user_id' THEN
      RETURN NEW;
    END IF;
  END IF;
  RAISE EXCEPTION 'audit_events is only ever added to' USING ERRCODE = 'insufficient_privilege';
END
$$;

CREATE TRIGGER "audit_events_append_only"
  BEFORE UPDATE OR DELETE ON "audit_events"
  FOR EACH ROW EXECUTE FUNCTION "audit_events_append_only"();

CREATE TRIGGER "audit_events_no_truncate"
  BEFORE TRUNCATE ON "audit_events"
  FOR EACH STATEMENT EXECUTE FUNCTION "audit_events_append_only"();
