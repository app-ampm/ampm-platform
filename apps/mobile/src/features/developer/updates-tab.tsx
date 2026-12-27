import { useLookForUpdates, usePhoneApps, useUpdatesBoard } from "@ampm/api-client";
import { formatMoment, type UpdatesBoard } from "@ampm/core";
import { Button, Callout, QueryErrorState, Row, Stack, Text } from "@ampm/ui";

import { RowsLoading } from "@/features/admin/rows-loading";
import { useGoToSignIn } from "@/navigation/sign-in";

import { JobHistory } from "./job-history";
import { JobRunning } from "./job-running";
import { LiveCard } from "./live-card";
import { PhoneAppsCard } from "./phone-apps-card";

/** When the server last looked, and the way to have it look now. */
function LookAgain({ board }: { readonly board: UpdatesBoard }) {
  const look = useLookForUpdates();
  const { reportedAt, isHelperHere } = board;
  return (
    <Row gap={3} justify="between" align="center" wrap>
      <Text tone="muted" className="min-w-36 flex-1" testID="developer-looked">
        {reportedAt ? `Checked ${formatMoment(reportedAt)}` : "Not checked yet"}
      </Text>
      <Button
        variant="secondary"
        size="sm"
        icon="refresh"
        disabled={!isHelperHere}
        loading={look.isPending}
        onPress={() => look.mutate()}
        testID="developer-look"
      >
        Check now
      </Button>
    </Row>
  );
}

/** What stands in the way of everything below: nobody listens on the server. */
function NoHelper({ board: { helperSeenAt, isHelperHere } }: { readonly board: UpdatesBoard }) {
  if (isHelperHere) return null;
  if (helperSeenAt) {
    return (
      <Callout kind="danger" title="The server has stopped listening">
        {`It was last heard of on ${formatMoment(helperSeenAt)}. Nothing can be put live from here until it is back.`}
      </Callout>
    );
  }
  return (
    <Callout kind="info" title="The server isn’t set up for this yet">
      One command on the server turns this page on. It is in the notes for the production server,
      under “Updates from the Developer page”.
    </Callout>
  );
}

/**
 * What is live and what is new (D-437): the server with the website and the portal, then the phone apps, then what was
 * done lately. It reads itself again while something runs.
 */
export function UpdatesTab() {
  const goToSignIn = useGoToSignIn();
  const query = useUpdatesBoard();
  const { data: board } = query;
  const phones = usePhoneApps(board?.history[0]?.id);
  if (query.isPending) return <RowsLoading testID="developer-loading" />;
  if (!board) {
    return (
      <QueryErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the updates" }}
        forbidden={{
          title: "Only for the Super Admin",
          description: "Nobody else can open this page.",
        }}
      />
    );
  }
  return (
    <Stack gap={4.5}>
      <NoHelper board={board} />
      {board.current ? <JobRunning job={board.current} isAway={query.isError} /> : null}
      <LookAgain board={board} />
      <LiveCard board={board} />
      <PhoneAppsCard board={board} phones={phones} />
      <JobHistory jobs={board.history} />
    </Stack>
  );
}
