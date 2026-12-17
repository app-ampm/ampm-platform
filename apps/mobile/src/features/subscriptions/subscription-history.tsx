import { useSubscriptionHistory } from "@ampm/api-client";
import type { SubscriptionHistoryEntry } from "@ampm/core";
import { Card, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { historyByline, historyTitle } from "./subscriptions.format";

function HistoryRow({ entry }: { readonly entry: SubscriptionHistoryEntry }) {
  return (
    <Stack gap={1} testID={`history-${entry.id}`}>
      <Text variant="body">{historyTitle(entry)}</Text>
      <Text variant="bodySmall" tone="muted">
        {historyByline(entry)}
      </Text>
      {entry.reason ? (
        <Text variant="bodySmall" tone="body">{`Reason: ${entry.reason}`}</Text>
      ) : null}
    </Stack>
  );
}

/** What happened to the subscription, newest first, with who did it and why (TW-14, D-216). */
export function SubscriptionHistory({ subscriptionId }: { readonly subscriptionId: string }) {
  const history = useSubscriptionHistory(subscriptionId);
  if (history.isError) {
    return (
      <SectionError title="History" error={history.error} onRetry={() => void history.refetch()} />
    );
  }
  const items = history.data?.items ?? [];
  return (
    <Stack gap={2} testID="subscription-history">
      <Text variant="heading">History</Text>
      <Card padding="sm">
        {history.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : items.length === 0 ? (
          <Text variant="bodySmall" tone="muted">
            Nothing has happened to this plan yet.
          </Text>
        ) : (
          <Stack gap={4}>
            {items.map((entry) => (
              <HistoryRow key={entry.id} entry={entry} />
            ))}
          </Stack>
        )}
      </Card>
    </Stack>
  );
}
