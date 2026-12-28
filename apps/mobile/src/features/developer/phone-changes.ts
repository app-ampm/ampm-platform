import type { GitHubReport, PhoneApp, ServerReport } from "@ampm/core";

export type MainChange = GitHubReport["changes"][number];

/** What the phones lack of the version that is live. */
export interface PhoneChanges {
  /** The changes that reach the phones, the newest first. */
  readonly changes: readonly MainChange[];
  /** The phone's own version is from before the changes that are known: there are more of them. */
  readonly hasMore: boolean;
  /** Those of them that an update alone may not carry. */
  readonly forNewApp: readonly MainChange[];
}

/** The version a phone runs: that of the last update it took, or else its own. Null for one Expo has none of. */
const phoneVersion = ({ build, update }: PhoneApp): string | null =>
  build && (update ? update.commit : build.commit);

/** The changes from the live version back to `since`, which is not among them. */
function between(changes: readonly MainChange[], live: number, since: string) {
  const start = changes.findIndex(({ commit }) => commit === since);
  if (start === -1) return { found: changes.slice(live), hasMore: true };
  return { found: changes.slice(live, Math.max(start, live)), hasMore: false };
}

/**
 * What this kind of phone lacks of the version that is live, going by the changes of main. Null while that can't be told:
 * no app was made yet, or the server hasn't said what runs or how main went.
 *
 *   phoneChanges(iphone, report)?.changes.length; // 12
 */
export function phoneChanges(app: PhoneApp, report: ServerReport | null): PhoneChanges | null {
  const main = report?.github?.changes ?? [];
  const live = main.findIndex(({ commit }) => commit === report?.server?.commit);
  const has = phoneVersion(app);
  if (!has || live === -1) return null;
  const { found, hasMore } = between(main, live, has);
  return {
    changes: found.filter(({ phones }) => phones !== "nothing"),
    hasMore,
    // An update that went through was enough for all that came before it.
    forNewApp: found.filter(({ phones }) => phones === "new_app"),
  };
}

/** Whether an update would bring this kind of phone anything; null while nobody can tell. */
export function isPhoneBehind(app: PhoneApp, report: ServerReport | null): boolean | null {
  const lacks = phoneChanges(app, report);
  if (lacks) return lacks.hasMore || lacks.changes.length > 0;
  const has = phoneVersion(app);
  return has !== null && has === report?.server?.commit ? false : null;
}

/** "12 changes", or "More than 40 changes" where the phone's own version is older than those that are known. */
export function lackingWords({ changes, hasMore }: PhoneChanges): string {
  const count = `${changes.length} change${changes.length === 1 ? "" : "s"}`;
  return hasMore ? `More than ${count}` : count;
}
