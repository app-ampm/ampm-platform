import type { PhoneApps, ProviderKeys, ServerReport, UpdatesBoard } from "@ampm/core";

import { isPhoneBehind } from "./phone-changes";

/*
 * What the Updates tab knows, and how far it can be relied on (D-440): nothing is called in order that nobody has seen to be.
 * No fetching.
 */

/** What is known of everything; the phones and the keys are asked for apart, and may still be on their way. */
export interface Known {
  readonly board: UpdatesBoard;
  readonly phones: PhoneApps | undefined;
  readonly keys: ProviderKeys | undefined;
}

/** The server reads GitHub each time it looks, once a minute, though not while it is at work on something. */
const GITHUB_IS_OLD_MS = 15 * 60_000;

/** The report, as long as the server still tells: an old one says how things were, not how they are. */
export const reportNow = ({ report, isHelperHere }: UpdatesBoard): ServerReport | null =>
  isHelperHere ? report : null;

/** Whether what the server says of GitHub is of now. */
export function isGitHubHeard(board: UpdatesBoard, now: Date): boolean {
  const fetchedAt = reportNow(board)?.github?.fetchedAt;
  if (!fetchedAt) return false;
  return board.current !== null || now.getTime() - Date.parse(fetchedAt) < GITHUB_IS_OLD_MS;
}

function isServerKnown(report: ServerReport | null): boolean {
  if (!report?.server || !report.portal || !report.latest) return false;
  return report.checks !== "unknown" && report.parts.length > 0;
}

/** Whether each app can be held against what is live. A token that is missing is spoken of, and so is known. */
function arePhonesKnown(phones: PhoneApps | undefined, report: ServerReport | null): boolean {
  if (!phones || phones.state === "no_answer") return false;
  if (phones.state !== "known") return true;
  return phones.apps.every((app) => !app.build || isPhoneBehind(app, report) !== null);
}

/** Whether everything has answered, so that what isn't spoken of is in order. */
export function isAllKnown({ board, phones, keys }: Known, now: Date): boolean {
  const report = reportNow(board);
  if (!isServerKnown(report) || !isGitHubHeard(board, now)) return false;
  return arePhonesKnown(phones, report) && keys !== undefined;
}

/** The newest version ran here and was taken off again: whoever puts it live once more should know. */
export function wasTakenOff({ releases, latest }: ServerReport): boolean {
  const [last, ...earlier] = releases;
  return last?.kind === "back" && earlier.some(({ version }) => version.commit === latest?.commit);
}
