import type { ServerRelease, UpdatesBoard } from "@ampm/core";
import { DataTable, Stack, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { whenLabel } from "@/features/admin/when.format";

import type { GitHubLinks } from "./github-links";
import { GoBackButton } from "./go-back-button";
import { PanelPart } from "./panel-part";
import { PullCell } from "./pull-cell";
import { VersionCell } from "./version-cell";

export interface ReleasesTableProps {
  readonly board: UpdatesBoard;
  readonly links: GitHubLinks | null;
  readonly now: Date;
}

interface RowOf {
  readonly key: string;
  readonly release: ServerRelease;
  readonly isLive: boolean;
  /** The one version the server still holds from before: only its newest line has the button. */
  readonly isWayBack: boolean;
}

function rowsOf({ report }: UpdatesBoard): readonly RowOf[] {
  const releases = report?.releases ?? [];
  const newestOf = (commit: string | undefined) =>
    releases.findIndex(({ version }) => version.commit === commit);
  const live = newestOf(report?.server?.commit);
  const before = newestOf(report?.previous?.commit);
  return releases.map((release, index) => ({
    key: `${release.at}-${release.version.commit}`,
    ...{ release, isLive: index === live, isWayBack: index === before },
  }));
}

interface CellProps {
  readonly row: RowOf;
  readonly board: UpdatesBoard;
}

function WhatCell({ row: { release } }: Pick<CellProps, "row">) {
  return (
    <Stack gap={1}>
      <Text weight="semibold">{release.version.subject}</Text>
      {release.kind === "back" ? (
        <Text tone="muted" className="text-md">
          Gone back to
        </Text>
      ) : null}
    </Stack>
  );
}

/** Whether it is live, and the way back to the one before. */
function NowCell({ row: { isLive, isWayBack }, board }: CellProps) {
  const previous = board.report?.previous;
  if (isLive) return <StatusMark label="Live" tone="success" />;
  if (isWayBack && previous) return <GoBackButton board={board} previous={previous} />;
  return <Text tone="muted">Replaced</Text>;
}

const columnsFor = ({ board, links, now }: ReleasesTableProps): DataTableColumn<RowOf>[] => [
  {
    ...{ key: "what", header: "Newest change in it", width: 220, grow: true },
    render: (row) => <WhatCell row={row} />,
  },
  {
    ...{ key: "version", header: "Version", width: 110 },
    render: ({ release }) => <VersionCell version={release.version} links={links} />,
  },
  {
    ...{ key: "pull", header: "Pull request", width: 120 },
    render: ({ release }) => <PullCell pull={release.version.pull} links={links} />,
  },
  {
    ...{ key: "when", header: "Put live", width: 170 },
    render: ({ release }) => <Text>{whenLabel(release.at, now)}</Text>,
  },
  {
    ...{ key: "now", header: "Now", width: 150 },
    holdsControl: ({ isWayBack }) => isWayBack,
    render: (row) => <NowCell row={row} board={board} />,
  },
];

/** The versions that were put live on the server, and beside the one before the way back to it. */
export function ReleasesTable(props: ReleasesTableProps) {
  const { board } = props;
  const previous = board.report?.previous;
  const rows = rowsOf(board);
  // Where the list doesn't have the version before, as on a server that only began to keep it, the way back stands alone.
  const isInList = rows.some(({ isWayBack }) => isWayBack);
  return (
    <PanelPart
      title="Versions put live"
      note="The server keeps one earlier version, so that is as far back as this page can go."
      testID="developer-releases"
    >
      {rows.length > 0 ? (
        <DataTable columns={columnsFor(props)} rows={rows} keyExtractor={({ key }) => key} />
      ) : (
        <Text tone="muted">The server hasn’t kept a list yet. It starts with the next update.</Text>
      )}
      {!isInList && previous ? (
        <Stack gap={2} align="start">
          <Text>{`The version before is “${previous.subject}”.`}</Text>
          <GoBackButton board={board} previous={previous} />
        </Stack>
      ) : null}
    </PanelPart>
  );
}
