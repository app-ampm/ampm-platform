import {
  isUpToDate,
  updateRefusal,
  type ServerReport,
  type UpdatesBoard,
  type VersionInfo,
} from "@ampm/core";
import { Button, ConfirmSheet, Row, Stack, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Fold } from "@/components/fold";
import { Panel } from "@/components/panel";

import { changesWord, liveHeading, REFUSAL_WORDS, versionDate } from "./updates.words";
import { useStartJob } from "./use-start-job";

const row = (key: string, label: string, version: VersionInfo | null): FactRow => ({
  key,
  label,
  value: version?.subject ?? "Not known",
  detail: version ? versionDate(version) : undefined,
});

/** What each part runs: one line while both are the same, as they are but for a job that broke off. */
function liveRows({ server, portal, latest }: ServerReport): readonly FactRow[] {
  const isSame = server !== null && server.commit === portal?.commit;
  const live = isSame
    ? [row("live", "Live now", server)]
    : [row("server", "Server and website", server), row("portal", "Portal", portal)];
  return latest && (!isSame || server.commit !== latest.commit)
    ? [...live, row("latest", "Newest", latest)]
    : live;
}

/** The changes that are not live yet, by name. */
function Waiting({ waiting, waitingCount }: ServerReport) {
  if (waiting.length === 0) return null;
  const more = (waitingCount ?? 0) - waiting.length;
  return (
    <Fold label={changesWord(waitingCount ?? waiting.length)} testID="developer-waiting">
      <Stack gap={2} accessibilityRole="list">
        {waiting.map(({ commit, subject }) => (
          <Text key={commit} role="listitem">
            {subject}
          </Text>
        ))}
        {more > 0 ? <Text tone="muted">{`And ${more} before these`}</Text> : null}
      </Stack>
    </Fold>
  );
}

/** Puts the newest version live, once somebody has said yes to what that means. */
function Release({
  board,
  latest,
}: {
  readonly board: UpdatesBoard;
  readonly latest: VersionInfo;
}) {
  const job = useStartJob();
  const refusal = updateRefusal("release", board);
  if (refusal === "up_to_date") return null;
  return (
    <>
      <Button
        icon="upload"
        disabled={refusal !== null}
        onPress={job.ask}
        testID="developer-release"
      >
        Put the latest version live
      </Button>
      <ConfirmSheet
        open={job.isOpen}
        onClose={job.close}
        title="Put the latest version live?"
        description="Everyone gets it: the website, the portal and the server. The portal may not answer for a minute while the server starts again. If the new version doesn’t start, the one before comes back by itself."
        confirmLabel="Put it live"
        loading={job.isStarting}
        onConfirm={() => job.start({ kind: "release", commit: latest.commit })}
        testID="developer-release-sheet"
      />
    </>
  );
}

/** Back to the version before: also while a wedding is on. */
function GoBack({
  board,
  previous,
}: {
  readonly board: UpdatesBoard;
  readonly previous: VersionInfo;
}) {
  const job = useStartJob();
  return (
    <>
      <Button
        variant="secondary"
        icon="undo"
        disabled={updateRefusal("roll_back", board) !== null}
        onPress={job.ask}
        testID="developer-roll-back"
      >
        Go back
      </Button>
      <ConfirmSheet
        open={job.isOpen}
        onClose={job.close}
        title="Go back to the version before?"
        description={`The server and the portal go back to “${previous.subject}”, ${versionDate(previous)}. The website stays as it is. Nothing anyone entered is lost. If the newer version changed the database, read its note in the release notes first.`}
        confirmLabel="Go back"
        destructive
        loading={job.isStarting}
        onConfirm={() => job.start({ kind: "roll_back" })}
        testID="developer-roll-back-sheet"
      />
    </>
  );
}

/** Why the newest version can't go live now. */
function Reason({ board }: { readonly board: UpdatesBoard }) {
  const refusal = updateRefusal("release", board);
  const words = refusal && refusal !== "no_helper" ? REFUSAL_WORDS[refusal] : null;
  if (!words) return null;
  const wedding = refusal === "wedding_live" ? board.report?.weddingLive : null;
  return (
    <Text tone="muted" testID="developer-reason">
      {wedding ? `${words} It is ${wedding}.` : words}
    </Text>
  );
}

/** The website, the portal and the server, which go live together: what runs, what is new, and the way there and back. */
export function LiveCard({ board }: { readonly board: UpdatesBoard }) {
  const { report } = board;
  if (!report) {
    return (
      <Panel title="Website, portal and server" testID="developer-live">
        <Text tone="muted">The server hasn’t said yet what it runs.</Text>
      </Panel>
    );
  }
  return (
    <Panel
      title={liveHeading(report)}
      tone={isUpToDate(report) ? "peacock" : "paper"}
      testID="developer-live"
    >
      <FactRows items={liveRows(report)} />
      <Waiting {...report} />
      <Reason board={board} />
      <Row gap={3} wrap>
        {report.latest ? <Release board={board} latest={report.latest} /> : null}
        {report.previous ? <GoBack board={board} previous={report.previous} /> : null}
      </Row>
    </Panel>
  );
}
