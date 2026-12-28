"""What the Developer page shows: `serverReport` in packages/core/src/schemas/server-report.ts."""

import box
import config
import db
import repo


def make(github):
    """What could not be found out is None, never a guess."""
    server, portal, previous = box.server_commit(), box.portal_commit(), box.previous_commit()
    latest = repo.whole(repo.git("rev-parse", config.BRANCH))
    # What is still to come is counted from the side that is further behind.
    live = portal if server == latest and portal else server
    waiting, count = repo.between(live, latest) if live and latest else ([], None)
    return {
        "server": repo.info(server),
        "portal": repo.info(portal),
        "previous": repo.info(previous),
        "latest": repo.info(latest),
        "checks": github.of(latest) if latest else "unknown",
        "waiting": waiting,
        "waitingCount": count,
        "weddingLive": db.live_wedding(),
        "freeDiskGb": box.free_disk_gb(),
        "parts": box.parts(),
        "releases": box.releases(),
        "databaseChanges": {
            "coming": repo.database_changes(server, latest),
            "sincePrevious": repo.database_changes(previous, server),
        },
        "github": {
            "repository": config.PROJECT,
            "branch": config.BRANCH,
            "fetchedAt": repo.fetched_at(),
            "tests": github.tests(latest) if latest else [],
            "changes": repo.changes(latest) if latest else [],
            "pulls": github.pulls(),
        },
    }
