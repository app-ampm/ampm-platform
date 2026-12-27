"""What the Developer page shows: `serverReport` in packages/core/src/schemas/server-updates.ts."""

import box
import config
import db
import repo


def make(checks):
    """What could not be found out is None, never a guess."""
    server, portal = box.server_commit(), box.portal_commit()
    latest = repo.whole(repo.git("rev-parse", config.BRANCH))
    # What is still to come is counted from the side that is further behind.
    live = portal if server == latest and portal else server
    waiting, count = repo.between(live, latest) if live and latest else ([], None)
    return {
        "server": repo.info(server),
        "portal": repo.info(portal),
        "previous": repo.info(box.previous_commit()),
        "latest": repo.info(latest),
        "checks": checks.of(latest) if latest else "unknown",
        "waiting": waiting,
        "waitingCount": count,
        "weddingLive": db.live_wedding(),
        "freeDiskGb": box.free_disk_gb(),
    }
