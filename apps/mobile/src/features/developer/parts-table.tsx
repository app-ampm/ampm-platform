import type { ServerPart, ServerReport } from "@ampm/core";
import { DataTable, StatusChip, Text, type DataTableColumn } from "@ampm/ui";

import { whenLabel } from "@/features/admin/when.format";

import type { GitHubLinks } from "./github-links";
import { PanelPart } from "./panel-part";
import { partWords } from "./updates.words";
import { VersionCell } from "./version-cell";

export interface PartsTableProps {
  readonly report: ServerReport;
  readonly links: GitHubLinks | null;
  readonly now: Date;
}

const WHAT: Readonly<Record<ServerPart["part"], string>> = {
  server: "Answers the apps, the portal and the website",
  worker: "Sends messages and does what takes longer",
  website: "The public pages, and the pages for guests and hotels",
  portal: "What clients and your team open in a browser",
};

/** Whether it answers, and whether it is the newest version. */
function State({ part, latest }: { readonly part: ServerPart; readonly latest: string | null }) {
  if (part.state === "down") return <StatusChip label="Not running" tone="danger" size="sm" />;
  if (part.state === "starting") return <StatusChip label="Starting" tone="warning" size="sm" />;
  if (!part.version || !latest) {
    return <StatusChip label="Running" tone="neutral" icon={null} size="sm" />;
  }
  return part.version.commit === latest ? (
    <StatusChip label="On the newest" tone="success" size="sm" />
  ) : (
    <StatusChip label="Older version" tone="neutral" size="sm" />
  );
}

/** What each part runs, told part by part: after an update that broke off they are not all the same. */
export function PartsTable({ report, links, now }: PartsTableProps) {
  const latest = report.latest?.commit ?? null;
  const columns: DataTableColumn<ServerPart>[] = [
    {
      ...{ key: "part", header: "Part", width: 220, grow: true },
      render: ({ part }) => (
        <>
          <Text weight="bold">{partWords(part)}</Text>
          <Text tone="muted" className="text-md">
            {WHAT[part]}
          </Text>
        </>
      ),
    },
    {
      ...{ key: "state", header: "State", width: 160 },
      render: (part) => <State part={part} latest={latest} />,
    },
    {
      ...{ key: "version", header: "Runs version", width: 130 },
      render: ({ version }) => <VersionCell version={version} links={links} />,
    },
    {
      ...{ key: "since", header: "Since", width: 170 },
      render: ({ since }) => <Text>{since ? whenLabel(since, now) : "Not known"}</Text>,
    },
  ];
  return (
    <PanelPart title="What each part runs" testID="developer-parts">
      <DataTable columns={columns} rows={report.parts} keyExtractor={({ part }) => part} />
    </PanelPart>
  );
}
