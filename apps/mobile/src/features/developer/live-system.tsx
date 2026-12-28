import {
  isUpToDate,
  RELEASE_NEEDS_GB,
  type ServerRelease,
  type ServerReport,
  type UpdateJob,
  type UpdatesBoard,
} from "@ampm/core";
import { Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Fold } from "@/components/fold";
import { whenLabel } from "@/features/admin/when.format";

import { ChangesTable } from "./changes-table";
import { gitHubLinks } from "./github-links";
import { JobsTable } from "./jobs-table";
import type { Known } from "./knowledge";
import { OldReport } from "./old-report";
import { PanelPart } from "./panel-part";
import { PartsTable } from "./parts-table";
import { ReleaseButton } from "./release-button";
import { ReleasesTable } from "./releases-table";
import { SystemPanel } from "./system-panel";
import { changesWord, versionLine } from "./updates.words";

const isOfTheServer = ({ kind }: UpdateJob): boolean => kind === "release" || kind === "roll_back";

/**
 * Whose doing a release was: whoever asked for it on this page, also when it broke off later, at the portal. Nothing is said
 * of one from before the jobs that are known.
 */
function askedBy({ version, at }: ServerRelease, jobs: readonly UpdateJob[]): string | undefined {
  const isIt = ({ commit, startedAt, finishedAt }: UpdateJob): boolean =>
    commit === version.commit &&
    startedAt !== null &&
    finishedAt !== null &&
    startedAt <= at &&
    at <= finishedAt;
  const job = jobs.filter(isOfTheServer).find(isIt);
  if (job) return job.requestedBy ? `By ${job.requestedBy}, from this page` : "From this page";
  const isCovered = jobs.length === 0 || jobs.some(({ requestedAt }) => requestedAt <= at);
  return isCovered ? "Not from this page, so by hand on the server" : undefined;
}

function putLive({ report, history }: UpdatesBoard, now: Date): FactRow | null {
  const [last] = report?.releases ?? [];
  if (!last || last.version.commit !== report?.server?.commit) return null;
  return {
    ...{ key: "put-live", label: "Put live" },
    value: whenLabel(last.at, now),
    detail: askedBy(last, history),
  };
}

function newest(report: ServerReport): FactRow {
  const { latest, waitingCount } = report;
  const label = { key: "newest", label: "Anything newer?" };
  if (!latest) return { ...label, value: null };
  if (isUpToDate(report)) {
    return { ...label, value: "No, this is the newest version on GitHub" };
  }
  const value = waitingCount
    ? `Yes, ${changesWord(waitingCount)}`
    : "Not all parts run the newest version";
  return { ...label, value, detail: `Newest: “${latest.subject}”, ${versionLine(latest)}` };
}

function factsOf(board: UpdatesBoard, report: ServerReport, now: Date): readonly FactRow[] {
  const { server, freeDiskGb, weddingLive } = report;
  const { isHelperHere } = board;
  const facts: readonly (FactRow | null)[] = [
    {
      ...{ key: "live", label: "Live now", value: server?.subject ?? null },
      detail: server ? versionLine(server) : undefined,
    },
    putLive(board, now),
    // What may have changed since: nothing is said of it once the server is silent.
    isHelperHere ? newest(report) : null,
    isHelperHere
      ? {
          ...{ key: "wedding", label: "Weddings" },
          value: weddingLive ?? "None is on, so nothing holds an update back",
        }
      : null,
    {
      ...{ key: "disk", label: "Free space" },
      value: freeDiskGb === null ? null : `${freeDiskGb} GB on the server`,
      detail: `An update needs ${RELEASE_NEEDS_GB} GB`,
    },
  ];
  return facts.filter((fact) => fact !== null);
}

interface PartProps {
  readonly board: UpdatesBoard;
  readonly report: ServerReport;
  readonly now: Date;
}

/** What would come with the next update, and the button for it. */
function NextUpdate({ board, report, now }: PartProps) {
  const { waiting, waitingCount, latest, github } = report;
  if (!latest) return <Text tone="muted">The newest version on GitHub isn’t known yet.</Text>;
  if (isUpToDate(report)) {
    if (!board.isHelperHere) return null;
    return <Text tone="muted">Nothing to put live: everything runs the newest version.</Text>;
  }
  const more = (waitingCount ?? 0) - waiting.length;
  return (
    <>
      {waiting.length > 0 ? (
        <PanelPart title="Comes with the next update" testID="developer-waiting">
          <ChangesTable
            changes={waiting}
            links={github && gitHubLinks(github.repository)}
            now={now}
          />
          {more > 0 ? <Text tone="muted">{`And ${more} before these.`}</Text> : null}
        </PanelPart>
      ) : null}
      <ReleaseButton board={board} latest={latest} />
    </>
  );
}

/** The website, the portal and the server, which go live together: what runs, what is new, and the way there and back. */
export function LiveSystem({ known, now }: { readonly known: Known; readonly now: Date }) {
  const { board } = known;
  const { report, history } = board;
  if (!report) {
    return (
      <SystemPanel system="live" known={known} now={now}>
        <Text tone="muted">The server hasn’t said yet what it runs.</Text>
      </SystemPanel>
    );
  }
  const links = report.github && gitHubLinks(report.github.repository);
  return (
    <SystemPanel system="live" known={known} now={now}>
      <OldReport board={board} now={now} />
      <FactRows items={factsOf(board, report, now)} />
      <NextUpdate board={board} report={report} now={now} />
      <Fold label="Advanced: parts and history" testID="developer-live-more">
        {report.parts.length > 0 ? <PartsTable report={report} links={links} now={now} /> : null}
        <ReleasesTable board={board} links={links} now={now} />
        <JobsTable jobs={history.filter(isOfTheServer)} links={links} now={now} />
      </Fold>
    </SystemPanel>
  );
}
