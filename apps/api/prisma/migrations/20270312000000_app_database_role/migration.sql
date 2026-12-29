-- What the running API may do in the database: read and write rows, and only add to the history. `ampm_app` is a group; the
-- login that belongs to it is made on the server (deploy/app-ampmverse/app-db-user.sh), and the tables stay the
-- migrations' own. An API that signs in as the owner works as before.

SET lock_timeout = '5s';

-- A role is the whole server's, and more than one database of a server may be migrated at once.
DO $$
BEGIN
  CREATE ROLE "ampm_app" NOLOGIN;
EXCEPTION WHEN duplicate_object OR unique_violation THEN
  NULL;
END
$$;

GRANT USAGE ON SCHEMA public TO "ampm_app";
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO "ampm_app";
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO "ampm_app";
-- And whatever a later migration makes.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "ampm_app";
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO "ampm_app";

-- The history is only ever added to (AC-21.2), each of its partitions as well, and the list of migrations is read alone.
DO $$
DECLARE
  one regclass;
BEGIN
  FOR one IN
    SELECT 'public.audit_events'::regclass
    UNION ALL SELECT inhrelid::regclass FROM pg_inherits WHERE inhparent = 'public.audit_events'::regclass
  LOOP
    EXECUTE format('REVOKE UPDATE, DELETE ON %s FROM "ampm_app"', one);
  END LOOP;
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    REVOKE INSERT, UPDATE, DELETE ON "_prisma_migrations" FROM "ampm_app";
  END IF;
END
$$;

-- The two things the API does that only an owner may, each a function that does that alone and runs as its owner.

-- Makes one month's partition of the history or of the messages, with UTC bounds, unless it is there. It waits five
-- seconds for the table and no longer, since every read and write of it queues behind. Rows of the month that sit in the
-- DEFAULT partition stop it: they have to be moved by hand (docs/data-model.md, section 3).
CREATE FUNCTION "add_month_partition"(parent text, month_start date)
RETURNS TABLE (outcome text, default_partition text, held int)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
SET lock_timeout = '5s'
AS $$
DECLARE
  split_on text := CASE parent WHEN 'audit_events' THEN 'occurred_at' WHEN 'notifications' THEN 'created_at' END;
  partition_name text := parent || '_' || to_char(month_start, 'YYYY_MM');
  starts timestamptz := month_start::timestamp AT TIME ZONE 'UTC';
  ends timestamptz := (month_start + interval '1 month') AT TIME ZONE 'UTC';
BEGIN
  IF split_on IS NULL OR month_start IS NULL OR extract(day FROM month_start) <> 1 THEN
    RAISE EXCEPTION 'no such partitioned table, or no start of a month' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  -- Before anything is looked at, so no row reaches DEFAULT meanwhile and a run beside this one waits. The other partitions
  -- stay unlocked.
  EXECUTE format('LOCK TABLE ONLY public.%I IN ACCESS EXCLUSIVE MODE', parent);
  IF EXISTS (
    SELECT FROM pg_inherits i JOIN pg_class c ON c.oid = i.inhrelid
    WHERE i.inhparent = format('public.%I', parent)::regclass AND c.relname = partition_name
  ) THEN
    RETURN QUERY SELECT 'exists'::text, NULL::text, 0;
    RETURN;
  END IF;
  SELECT c.relname::text INTO default_partition
  FROM pg_partitioned_table p JOIN pg_class c ON c.oid = p.partdefid
  WHERE p.partrelid = format('public.%I', parent)::regclass;
  IF default_partition IS NOT NULL THEN
    EXECUTE format('SELECT count(*)::int FROM public.%I WHERE %I >= $1 AND %I < $2', default_partition, split_on, split_on)
      INTO held USING starts, ends;
    IF held > 0 THEN
      outcome := 'blocked';
      RETURN NEXT;
      RETURN;
    END IF;
  END IF;
  EXECUTE format(
    'CREATE TABLE public.%I PARTITION OF public.%I FOR VALUES FROM (%L) TO (%L)',
    partition_name, parent, starts, ends
  );
  IF parent = 'audit_events' THEN
    EXECUTE format('REVOKE UPDATE, DELETE ON public.%I FROM "ampm_app"', partition_name);
  END IF;
  RETURN QUERY SELECT 'created'::text, NULL::text, 0;
END
$$;

-- Reads the hotels' search view afresh, while it goes on being read.
CREATE FUNCTION "refresh_hotel_search"() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.hotel_search;
END
$$;

REVOKE ALL ON FUNCTION "add_month_partition"(text, date), "refresh_hotel_search"() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "add_month_partition"(text, date), "refresh_hotel_search"() TO "ampm_app";
