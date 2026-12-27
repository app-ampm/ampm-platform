import type { UpdateRefusal } from "@ampm/core";

/** What the API answers when a job can't be started; the page says it before anybody presses, in words of its own. */
export const REFUSAL_SAYS: Readonly<Record<UpdateRefusal, string>> = {
  no_helper: "The server isn’t listening for updates just now",
  busy: "Something is already being done. Wait until it has finished",
  not_known: "The server hasn’t said yet what it runs. Check again in a minute",
  up_to_date: "The latest version is live already",
  checks_running: "The tests of the latest version are still running",
  checks_failed: "The tests of the latest version failed, so it can’t go live",
  checks_unknown: "GitHub hasn’t said how the tests of the latest version went",
  wedding_live: "A wedding is on. Updates wait until it is over",
  no_room: "The server’s disk is too full for an update",
  nothing_before: "There is no earlier version to go back to",
  not_latest: "A newer version came in. Look at it first, then put it live",
};
