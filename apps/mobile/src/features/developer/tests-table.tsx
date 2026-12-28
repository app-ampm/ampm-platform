import type { GitHubTest } from "@ampm/core";
import { DataTable, Link, StatusChip, Text, type DataTableColumn, type StatusTone } from "@ampm/ui";

import { tookWords } from "./updates.words";

const STATES: Readonly<
  Record<GitHubTest["state"], { readonly label: string; readonly tone: StatusTone }>
> = {
  passed: { label: "Passed", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
  running: { label: "Running", tone: "warning" },
  skipped: { label: "Not needed", tone: "neutral" },
};
const ORDER: readonly GitHubTest["state"][] = ["failed", "running", "passed", "skipped"];

const COLUMNS: readonly DataTableColumn<GitHubTest>[] = [
  {
    ...{ key: "name", header: "Test", width: 200, grow: true },
    render: ({ name }) => <Text weight="bold">{name}</Text>,
  },
  {
    ...{ key: "state", header: "Result", width: 130 },
    render: ({ state }) => <StatusChip {...STATES[state]} size="sm" />,
  },
  {
    ...{ key: "took", header: "Took", width: 130 },
    render: ({ seconds, state }) => (
      <Text variant="data">{state === "running" ? "Still running" : tookWords(seconds)}</Text>
    ),
  },
  {
    ...{ key: "url", header: "On GitHub", width: 120 },
    render: ({ name, url }) => (
      <Link external href={url} variant="standalone" accessibilityLabel={`Open the test ${name}`}>
        Open
      </Link>
    ),
  },
];

/** Every test GitHub ran on the newest version, what went wrong first. */
export function TestsTable({ tests }: { readonly tests: readonly GitHubTest[] }) {
  const rows = [...tests].sort(
    (one, other) => ORDER.indexOf(one.state) - ORDER.indexOf(other.state),
  );
  return <DataTable columns={COLUMNS} rows={rows} keyExtractor={({ url }) => url} />;
}
