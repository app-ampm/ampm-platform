#!/usr/bin/env python3
"""Which routes of the API were slow, from the line it writes for each request (D-471).

    python3 deploy/slow-routes.py                    yesterday, as India counts days, from what keep-logs.sh kept
    python3 deploy/slow-routes.py --day 2027-01-05   another day
    docker logs ampm-api-1 2>&1 | python3 deploy/slow-routes.py --day "$(TZ=Asia/Kolkata date +%F)" -

The slowest comes first: the time that 95 of 100 requests of a route stayed within, so that one odd request doesn't
make a route look slow. Python 3.9 and its own library, as on the server.
"""

import argparse
import gzip
import json
import sys
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

INDIA = timezone(timedelta(hours=5, minutes=30))
KEPT = Path("/var/www/vhosts/app.ampmverse.com/ampm-backups/logs")


def lines_of(paths):
    """Every line of the files, compressed or not, and of the standard input for "-"."""
    for path in paths:
        if str(path) == "-":
            yield from sys.stdin
            continue
        opened = gzip.open(path, "rt", errors="replace") if str(path).endswith(".gz") else open(path, errors="replace")
        with opened as file:
            yield from file


def requests_on(day, lines):
    """(method and route, milliseconds, whether it failed) of each request that was answered on that day in India."""
    for line in lines:
        if '"http.request"' not in line:
            continue
        try:
            entry = json.loads(line)
            at = datetime.fromisoformat(entry["time"].replace("Z", "+00:00")).astimezone(INDIA)
            fields = entry["fields"]
            if entry["event"] == "http.request" and at.date() == day:
                yield f'{fields["method"]} {fields["route"]}', int(fields["ms"]), int(fields["status"]) >= 500
        except (ValueError, KeyError, TypeError):
            continue  # cut off by the log's own rotation, or somebody else's line


def within(times, share):
    """The time that this share of the requests stayed within; `times` in order."""
    return times[max(0, -(-len(times) * share // 100) - 1)]


def table(requests, top):
    routes = defaultdict(list)
    failed = defaultdict(int)
    for route, ms, is_failed in requests:
        routes[route].append(ms)
        failed[route] += is_failed
    rows = []
    for route, times in routes.items():
        times.sort()
        rows.append((within(times, 95), times[-1], within(times, 50), len(times), failed[route], route))
    rows.sort(reverse=True)
    return rows[:top], sum(len(times) for times in routes.values()), sum(failed.values())


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    yesterday = (datetime.now(INDIA) - timedelta(days=1)).date()
    parser.add_argument("--day", type=lambda text: datetime.strptime(text, "%Y-%m-%d").date(), default=yesterday)
    parser.add_argument("--top", type=int, default=20, help="how many routes to show (20)")
    parser.add_argument("files", nargs="*", type=Path, help='log files, or "-" for the standard input')
    args = parser.parse_args()

    files = args.files or sorted(KEPT.glob("ampm-api-*.log.gz"))
    rows, asked, failed = table(requests_on(args.day, lines_of(files)), args.top)
    if not rows:
        print(f"No request of {args.day} in {len(files)} log file(s).", file=sys.stderr)
        return 1
    print(f"{args.day}: {asked} requests, {failed} answered 500 or above. Times in milliseconds.")
    print(f"{'95 of 100':>10} {'slowest':>8} {'half':>6} {'asked':>7} {'failed':>7}  route")
    for most, slowest, half, count, broken, route in rows:
        print(f"{most:>10} {slowest:>8} {half:>6} {count:>7} {broken:>7}  {route}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
