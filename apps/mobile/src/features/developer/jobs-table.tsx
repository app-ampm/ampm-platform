import { useState } from "react";

import type { UpdateJob } from "@ampm/core";
import { Button, DataTable, Sheet, Stack, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { whenLabel } from "@/features/admin/when.format";

import type { GitHubLinks } from "./github-links";
import { PanelPart } from "./panel-part";
import { jobDone } from "./updates.words";
import { VersionCell } from "./version-cell";

interface LogSheetProps {
  readonly job: UpdateJob | null;
  readonly onClose: () => void;
}

/** The last lines a job wrote, for whoever looks into it. */
function LogSheet({ job, onClose }: LogSheetProps) {
  return (
    <Sheet
      open={job !== null}
      onClose={onClose}
      title="What the server wrote"
      size="full"
      asksBeforeClosing={false}
      testID="developer-log"
    >
      <Stack gap={3}>
        {job?.problem ? <Text weight="semibold">{job.problem}</Text> : null}
        <Text selectable tone="muted" className="text-md">
          {job?.log}
        </Text>
      </Stack>
    </Sheet>
  );
}

function WhatCell({ job }: { readonly job: UpdateJob }) {
  return (
    <Stack gap={1}>
      <Text weight="semibold">{jobDone(job)}</Text>
      {job.problem ? (
        <Text tone="muted" className="text-md">
          {job.problem}
        </Text>
      ) : null}
    </Stack>
  );
}

interface ColumnOptions {
  readonly links: GitHubLinks | null;
  readonly now: Date;
  readonly onOpen: (job: UpdateJob) => void;
}

/** The way to what the server wrote, for a job it wrote anything of. */
function LogCell({ job, onOpen }: Pick<ColumnOptions, "onOpen"> & { readonly job: UpdateJob }) {
  if (!job.log) return <Text tone="muted">Nothing</Text>;
  return (
    <Button
      variant="secondary"
      size="sm"
      onPress={() => onOpen(job)}
      accessibilityLabel={`Read what the server wrote: ${jobDone(job)}`}
      testID={`developer-log-${job.id}`}
    >
      Read
    </Button>
  );
}

const columnsFor = ({ links, now, onOpen }: ColumnOptions): DataTableColumn<UpdateJob>[] => [
  {
    ...{ key: "what", header: "What", width: 220, grow: true },
    render: (job) => <WhatCell job={job} />,
  },
  {
    ...{ key: "result", header: "Result", width: 110 },
    render: ({ status }) =>
      status === "failed" ? (
        <StatusMark label="Failed" tone="danger" />
      ) : (
        <StatusMark label="Done" tone="success" />
      ),
  },
  {
    ...{ key: "version", header: "Version", width: 110 },
    render: ({ commit }) => <VersionCell version={commit ? { commit } : null} links={links} />,
  },
  {
    ...{ key: "by", header: "By", width: 130, minWidth: 100 },
    render: ({ requestedBy }) => <Text>{requestedBy}</Text>,
  },
  {
    ...{ key: "when", header: "When", width: 170, minWidth: 120 },
    render: (job) => <Text>{whenLabel(job.finishedAt ?? job.requestedAt, now)}</Text>,
  },
  {
    ...{ key: "log", header: "Written", width: 110 },
    holdsControl: ({ log }) => Boolean(log),
    render: (job) => <LogCell job={job} onOpen={onOpen} />,
  },
];

export interface JobsTableProps extends Omit<ColumnOptions, "onOpen"> {
  readonly jobs: readonly UpdateJob[];
}

/** What was asked for on this page, by whom and how it went, the newest first. */
export function JobsTable({ jobs, links, now }: JobsTableProps) {
  const [shown, setShown] = useState<UpdateJob | null>(null);
  return (
    <PanelPart title="Asked for on this page" testID="developer-history">
      {jobs.length > 0 ? (
        <DataTable
          columns={columnsFor({ links, now, onOpen: setShown })}
          rows={jobs}
          keyExtractor={({ id }) => id}
        />
      ) : (
        <Text tone="muted">Nothing yet.</Text>
      )}
      <LogSheet job={shown} onClose={() => setShown(null)} />
    </PanelPart>
  );
}
