# The disk alert (HF-G13)

Every store on the box shares one filesystem: the media store and its snapshots, the database and its WAL archive, the backups and Docker's data. How the disk check works, its levels and the order to free space in are in [production-setup.md §6](../production-setup.md#6-disk-space-d-177). This runbook is what to do when its alert arrives.

## The alert

Every 15 minutes the worker's `system.disk_check` measures the free space and compares it with configuration `storage.disk_guard` (warning 12 GiB, floor 9 GiB by default). Every active Super Admin and Hotel team member is told, in the app and by email:

- **Low** (under the warning level): plan to free space today.
- **Critical** (under the floor): the hotel form already refuses new files.

A move to a worse level alerts at once, then at most once a day per level while it stays there; a notice follows once the space is back above the warning level.

## What the hotel form does

Before a file is registered, the API checks that the file would still leave the floor free. If not, the register fails with 503 "Files can't be received right now. Please try again later." and nothing is reserved. The form's answers still save, submit and review all work, and files already kept are untouched.

## Check

On the box:

```bash
df -h /
docker system df
docker exec -i ampm-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
SELECT started_at, status, detail_json, error FROM job_runs WHERE job_name = 'system.disk_check' ORDER BY started_at DESC LIMIT 5;
SQL
du -sh ~/ampm-prod-storage ~/ampm-backups/pgdump ~/ampm-backups/media-prod
# The snapshots and the backup repository belong to the containers' users; read their size through the
# database image, read-only and with no network:
docker run --rm --network none --user 0 --entrypoint du \
  -v "$HOME/ampm-media-snapshots:/snapshots:ro" -v "$HOME/ampm-backups/pgbackrest-prod:/pgbackrest:ro" \
  ampm-prod-postgres:current -sh /snapshots /pgbackrest
```

On 16 Dec 2026 the disk had 35 GB free (82% used); the media store was 17 MB, its snapshots 17 MB and the backup repository 157 MB. Docker's images and build cache take most of the rest.

Each deploy adds a build-cache layer of about 5 GB. The deploy trims the cache to 8 GiB after its gate passes, so a sudden drop usually means a deploy failed before its trim, or another tenant on the box is growing.

## Free space

Follow the order in production-setup.md §6: the build cache first (`docker builder prune -f`), then app images older than the rollback target, then old safety dumps. Never prune volumes, and never delete from the WAL archive or the pgBackRest repository by hand.

If the backup repository or the database volume is the one growing, archiving may be stuck. A stuck archive keeps every WAL segment in the database volume, fills the disk and freezes point-in-time recovery, so check it before anything else:

```bash
docker exec -i ampm-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
SELECT last_archived_time, failed_count, last_failed_time FROM pg_stat_archiver;
SQL
docker logs --tail=50 ampm-pgbackrest-1
```

`last_archived_time` should be within the last few minutes (a segment is forced out every 60 seconds while the database is written to). A recent `last_failed_time` means archiving is failing now: its reason is in the postgres container's log.

When that is not enough, add disk with the host, or move media to online storage (the plan's §4.5). Decide that with the developer before the floor is reached again.

## Afterwards

- Run `df -h /` again and wait for the next disk check (within 15 minutes): it sends the all-clear notice once the space is above the warning level.
- Upload one photo to a test request's form (mode `test_only`) or a test hotel's gallery, to prove files are accepted again.
- To change the levels, a Super Admin uses the admin console: Configuration, "Disk space alerts". The floor is at least 9 GiB and the warning level is above it. The worker reads the new values within 5 minutes.
