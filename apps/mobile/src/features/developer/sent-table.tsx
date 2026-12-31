import { listInWords, type SentUpdate } from "@ampm/core";
import { DataTable, Text, type DataTableColumn } from "@ampm/ui";

import { whenLabel } from "@/features/admin/when.format";

import type { GitHubLinks } from "./github-links";
import { PanelPart } from "./panel-part";
import { PLATFORM_WORDS } from "./updates.words";
import { VersionCell } from "./version-cell";

export interface SentTableProps {
  readonly sent: readonly SentUpdate[];
  readonly links: GitHubLinks | null;
  readonly now: Date;
}

/** The updates that went to the phones, whoever sent them. */
export function SentTable({ sent, links, now }: SentTableProps) {
  const columns: DataTableColumn<SentUpdate>[] = [
    {
      ...{ key: "message", header: "What changed", width: 220, grow: true },
      render: ({ message }) => <Text weight="semibold">{message || "Nothing was written"}</Text>,
    },
    {
      ...{ key: "platforms", header: "For", width: 160 },
      render: ({ platforms }) => (
        <Text>{listInWords(platforms.map((platform) => PLATFORM_WORDS[platform]))}</Text>
      ),
    },
    {
      ...{ key: "version", header: "Version", width: 110 },
      render: ({ commit }) => <VersionCell version={commit ? { commit } : null} links={links} />,
    },
    {
      ...{ key: "when", header: "Sent", width: 170 },
      render: ({ sentAt }) => <Text>{whenLabel(sentAt, now)}</Text>,
    },
  ];
  return (
    <PanelPart title="Updates that were sent" testID="developer-sent">
      {sent.length > 0 ? (
        <DataTable columns={columns} rows={sent} keyExtractor={({ id }) => id} />
      ) : (
        <Text tone="muted">None yet.</Text>
      )}
    </PanelPart>
  );
}
