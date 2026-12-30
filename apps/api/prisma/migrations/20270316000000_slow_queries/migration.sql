-- What the database spends its time on, added up by query (D-455): `pg_stat_statements`, read by hand from the monitoring
-- runbook. It counts only where the server loads the library at its start (infra/postgres/postgresql.conf). Only a
-- superuser may add it, which the owner of the tables is on AMPM's servers and needn't be on a developer's own: there it is
-- left out, and nothing in the application asks for it. Expand only.

DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
EXCEPTION
  WHEN insufficient_privilege OR undefined_file OR feature_not_supported THEN
    RAISE NOTICE 'pg_stat_statements was left out: %', SQLERRM;
END
$$;
