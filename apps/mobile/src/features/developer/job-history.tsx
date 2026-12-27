import { useState } from "react";

import { formatMoment, type UpdateJob } from "@ampm/core";
import { Button, Row, Sheet, Stack, StatusChip, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { jobDone } from "./updates.words";

/** The last lines a job wrote, for whoever looks into it. */
function LogSheet({
  job,
  onClose,
}: {
  readonly job: UpdateJob | null;
  readonly onClose: () => void;
}) {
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
        {job?.problem ? <Text weight="bold">{job.problem}</Text> : null}
        <Text selectable tone="muted" className="text-md">
          {job?.log}
        </Text>
      </Stack>
    </Sheet>
  );
}

interface FailedProps {
  readonly job: UpdateJob;
  readonly open: (job: UpdateJob) => void;
}

/** Under a job that failed: that it did, and the way to what the server wrote. */
function Failed({ job, open }: FailedProps) {
  return (
    <Row gap={2} align="center" wrap>
      <StatusChip label="Failed" tone="danger" />
      {job.log ? (
        <Button
          variant="ghost"
          size="sm"
          onPress={() => open(job)}
          testID={`developer-log-${job.id}`}
        >
          See details
        </Button>
      ) : null}
    </Row>
  );
}

/** What was asked for lately, the newest first; a failed one says why and shows its last lines. */
export function JobHistory({ jobs }: { readonly jobs: readonly UpdateJob[] }) {
  const [shown, setShown] = useState<UpdateJob | null>(null);
  if (jobs.length === 0) return null;
  const items = jobs.map((job) => ({
    key: job.id,
    label: formatMoment(job.finishedAt ?? job.requestedAt),
    value: jobDone(job),
    detail: job.problem ?? `By ${job.requestedBy}`,
    below: job.status === "failed" ? <Failed job={job} open={setShown} /> : undefined,
  }));
  return (
    <Panel title="Lately" testID="developer-history">
      <FactRows items={items} />
      <LogSheet job={shown} onClose={() => setShown(null)} />
    </Panel>
  );
}
