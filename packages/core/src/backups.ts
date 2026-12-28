/**
 * How long AMPM's own backups still hold what was erased, in days. The files' nightly copies go after 14; the
 * database's weekly copy goes once the one after next is 14 days old, which is up to three weeks (production-setup.md §5).
 */
export const BACKUP_KEPT_DAYS = 21;
