import type { OpenPull } from "@ampm/core";
import { DataTable, Text, type DataTableColumn } from "@ampm/ui";

import { whenLabel } from "@/features/admin/when.format";

import type { GitHubLinks } from "./github-links";
import { PanelPart } from "./panel-part";
import { PullCell } from "./pull-cell";

export interface OpenPullsProps {
  /** Null when GitHub didn't say. */
  readonly pulls: readonly OpenPull[] | null;
  readonly links: GitHubLinks;
  readonly now: Date;
}

/** Work that was handed in and isn't merged: none of it can go live from here. */
export function OpenPulls({ pulls, links, now }: OpenPullsProps) {
  const columns: DataTableColumn<OpenPull>[] = [
    {
      ...{ key: "title", header: "What it is", width: 220, grow: true },
      render: ({ title }) => <Text weight="semibold">{title}</Text>,
    },
    {
      ...{ key: "number", header: "Pull request", width: 120 },
      render: ({ number }) => <PullCell pull={number} links={links} />,
    },
    {
      ...{ key: "opened", header: "Opened", width: 170 },
      render: ({ openedAt }) => <Text>{whenLabel(openedAt, now)}</Text>,
    },
  ];
  return (
    <PanelPart
      title="Open pull requests"
      note="Handed in and not merged yet. They are merged on GitHub, not here."
      testID="developer-pulls"
    >
      {pulls && pulls.length > 0 ? (
        <DataTable columns={columns} rows={pulls} keyExtractor={({ number }) => String(number)} />
      ) : (
        <Text tone="muted">{pulls ? "None is open." : "GitHub hasn’t said."}</Text>
      )}
    </PanelPart>
  );
}
