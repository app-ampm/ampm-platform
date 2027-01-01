import { useFailures } from "@ampm/api-client";
import type { FailedJob, FailedMessage } from "@ampm/core";
import { Callout, DataTable, QueryErrorState, Stack, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { messageName } from "@/features/admin/message-names";
import { notificationChannelLabel } from "@/features/admin/notifications.format";
import { RowsLoading } from "@/features/admin/rows-loading";
import { whenLabel } from "@/features/admin/when.format";
import { Panel } from "@/components/panel";
import { useGoToSignIn } from "@/navigation/sign-in";

import { howItFailed, jobName, jobStanding, messageFor, timesFailed } from "./failures.words";

function JobCell({ job }: { readonly job: FailedJob }) {
  return (
    <Stack gap={1}>
      <Text weight="semibold">{jobName(job.name)}</Text>
      {job.problem ? (
        <Text tone="muted" className="text-md">
          {job.problem}
        </Text>
      ) : null}
    </Stack>
  );
}

function StandingCell({ job }: { readonly job: FailedJob }) {
  const standing = jobStanding(job);
  return standing ? <StatusMark {...standing} /> : <Text tone="muted">Not known</Text>;
}

const jobColumns = (now: Date): DataTableColumn<FailedJob>[] => [
  {
    ...{ key: "what", header: "What", width: 260, grow: true },
    render: (job) => <JobCell job={job} />,
  },
  {
    ...{ key: "times", header: "Failed", width: 110 },
    render: ({ times }) => <Text>{timesFailed(times)}</Text>,
  },
  {
    ...{ key: "when", header: "The last time", width: 160 },
    render: ({ at }) => <Text>{whenLabel(at, now)}</Text>,
  },
  {
    ...{ key: "since", header: "Since then", width: 140 },
    render: (job) => <StandingCell job={job} />,
  },
];

const messageColumns = (now: Date): DataTableColumn<FailedMessage>[] => [
  {
    ...{ key: "what", header: "Message", width: 200, grow: true },
    render: ({ templateKey }) => <Text weight="semibold">{messageName(templateKey)}</Text>,
  },
  {
    ...{ key: "who", header: "For", width: 170, minWidth: 130 },
    render: (message) => <Text>{messageFor(message)}</Text>,
  },
  {
    ...{ key: "channel", header: "By", width: 120, minWidth: 96 },
    render: ({ channel }) => <Text>{notificationChannelLabel(channel)}</Text>,
  },
  {
    ...{ key: "how", header: "What happened", width: 170, minWidth: 140 },
    render: (message) => <Text>{howItFailed(message)}</Text>,
  },
  {
    ...{ key: "when", header: "Written", width: 160, minWidth: 120 },
    render: ({ writtenAt }) => <Text>{whenLabel(writtenAt, now)}</Text>,
  },
];

function JobsPanel({ jobs }: { readonly jobs: readonly FailedJob[] }) {
  return (
    <Panel title="Work the server does by itself" testID="developer-failed-jobs">
      {jobs.length > 0 ? (
        <DataTable columns={jobColumns(new Date())} rows={jobs} keyExtractor={({ name }) => name} />
      ) : (
        <Text tone="muted">Nothing failed in the last 30 days.</Text>
      )}
    </Panel>
  );
}

interface MessagesPanelProps {
  readonly messages: readonly FailedMessage[];
  readonly count: number;
}

function MessagesPanel({ messages, count }: MessagesPanelProps) {
  return (
    <Panel title="Messages that did not arrive" testID="developer-failed-messages">
      {count > messages.length ? (
        <Text tone="muted">{`The newest ${messages.length} of ${count}.`}</Text>
      ) : null}
      {messages.length > 0 ? (
        <DataTable
          columns={messageColumns(new Date())}
          rows={messages}
          keyExtractor={({ id }) => id}
        />
      ) : (
        <Text tone="muted">Every message of the last 30 days arrived, or is on its way.</Text>
      )}
    </Panel>
  );
}

/** What failed in the last thirty days (D-452): the server's own work, and the messages. It only shows. */
export function FailuresTab() {
  const goToSignIn = useGoToSignIn();
  const { data, isPending, error, refetch } = useFailures();
  if (isPending) return <RowsLoading testID="developer-failures-loading" />;
  if (!data) {
    return (
      <QueryErrorState
        error={error}
        onRetry={() => void refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see what failed" }}
        forbidden={{
          title: "Only for the Super Admin",
          description: "Nobody else can open this page.",
        }}
      />
    );
  }
  return (
    <Stack gap={6}>
      {data.isQueueHeard ? null : (
        <Callout kind="warning" title="The list may not be complete">
          The part of the server that hands out its work does not answer right now.
        </Callout>
      )}
      <JobsPanel jobs={data.jobs} />
      <MessagesPanel messages={data.messages} count={data.messageCount} />
    </Stack>
  );
}
