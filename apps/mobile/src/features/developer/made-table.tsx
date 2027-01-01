import type { MadeApp } from "@ampm/core";
import { DataTable, Link, Text, type DataTableColumn, type StatusTone } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { whenLabel } from "@/features/admin/when.format";

import type { GitHubLinks } from "./github-links";
import { PanelPart } from "./panel-part";
import { appNumber, PLATFORM_WORDS } from "./updates.words";
import { VersionCell } from "./version-cell";

const OUTCOMES: Readonly<
  Record<MadeApp["outcome"], { readonly label: string; readonly tone: StatusTone }>
> = {
  made: { label: "Made", tone: "success" },
  making: { label: "Being made", tone: "warning" },
  failed: { label: "Failed", tone: "danger" },
  stopped: { label: "Stopped", tone: "neutral" },
};

export interface MadeTableProps {
  readonly made: readonly MadeApp[];
  readonly links: GitHubLinks | null;
  readonly now: Date;
}

/** The apps Expo made, or tried to, each with its page there. */
export function MadeTable({ made, links, now }: MadeTableProps) {
  const columns: DataTableColumn<MadeApp>[] = [
    {
      ...{ key: "app", header: "App", width: 180, grow: true },
      render: (app) => (
        <Text weight="semibold">{`${PLATFORM_WORDS[app.platform]} ${appNumber(app) ?? ""}`}</Text>
      ),
    },
    {
      ...{ key: "outcome", header: "Result", width: 140 },
      render: ({ outcome }) => <StatusMark {...OUTCOMES[outcome]} />,
    },
    {
      ...{ key: "version", header: "From version", width: 130 },
      render: ({ commit }) => <VersionCell version={commit ? { commit } : null} links={links} />,
    },
    {
      ...{ key: "when", header: "When", width: 170 },
      render: ({ madeAt }) => <Text>{madeAt ? whenLabel(madeAt, now) : "Not finished"}</Text>,
    },
    {
      ...{ key: "url", header: "On Expo", width: 110 },
      render: ({ url }) => (
        <Link external href={url} variant="standalone" accessibilityLabel="Open this app on Expo">
          Open
        </Link>
      ),
    },
  ];
  return (
    <PanelPart title="Apps that were made" testID="developer-made">
      {made.length > 0 ? (
        <DataTable columns={columns} rows={made} keyExtractor={({ id }) => id} />
      ) : (
        <Text tone="muted">None yet.</Text>
      )}
    </PanelPart>
  );
}
