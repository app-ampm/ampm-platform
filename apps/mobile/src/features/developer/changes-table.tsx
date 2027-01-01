import type { ReactNode } from "react";

import type { VersionInfo } from "@ampm/core";
import { DataTable, Text, useLayoutAt, type DataTableColumn } from "@ampm/ui";

import { whenLabel } from "@/features/admin/when.format";

import { ChangeRows } from "./change-rows";
import type { GitHubLinks } from "./github-links";
import { PullCell } from "./pull-cell";
import { VersionCell } from "./version-cell";

export interface ChangesTableProps<Change extends VersionInfo> {
  readonly changes: readonly Change[];
  readonly links: GitHubLinks | null;
  readonly now: Date;
  /** One more column, for where a change is by now. */
  readonly state?:
    { readonly header: string; readonly render: (change: Change) => ReactNode } | undefined;
}

function columnsFor<Change extends VersionInfo>(
  props: ChangesTableProps<Change>,
): DataTableColumn<Change>[] {
  const { links, now, state } = props;
  return [
    {
      ...{ key: "what", header: "Change", width: 220, grow: true },
      render: ({ subject }) => <Text weight="semibold">{subject}</Text>,
    },
    ...(state ? [{ key: "state", width: 140, ...state }] : []),
    {
      ...{ key: "version", header: "Version", width: 110 },
      render: (version) => <VersionCell version={version} links={links} />,
    },
    {
      ...{ key: "pull", header: "Pull request", width: 120 },
      render: ({ pull }) => <PullCell pull={pull} links={links} />,
    },
    {
      ...{ key: "when", header: "Merged", width: 170 },
      render: ({ committedAt }) => <Text>{whenLabel(committedAt, now)}</Text>,
    },
  ];
}

/** Changes of the main branch, the newest first: what each brought, and where it is on GitHub. */
export function ChangesTable<Change extends VersionInfo>(props: ChangesTableProps<Change>) {
  const isWide = useLayoutAt("md");
  if (!isWide) return <ChangeRows {...props} />;
  return (
    <DataTable
      columns={columnsFor(props)}
      rows={props.changes}
      keyExtractor={({ commit }) => commit}
    />
  );
}
