import { useSubscriptionHistory } from "@ampm/api-client";
import { formatShortDay, type SubscriptionHistoryEntry } from "@ampm/core";
import { FactList, SectionError, Skeleton, Text, type FactListItem } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { historyBy, historyTitle } from "./subscriptions.format";

function historyItem(entry: SubscriptionHistoryEntry, now: Date): FactListItem {
  return {
    key: entry.id,
    label: formatShortDay(entry.occurredAt, now),
    title: historyTitle(entry),
    detail: entry.reason ? `${historyBy(entry)}. ${entry.reason}` : historyBy(entry),
  };
}

/**
 * What has happened to the subscription, newest first, with who did it and why (TW-14, D-216).
 *
 *   <SubscriptionHistory subscriptionId={id} />
 */
export function SubscriptionHistory({ subscriptionId }: { readonly subscriptionId: string }) {
  const history = useSubscriptionHistory(subscriptionId);
  if (history.isError) {
    return (
      <SectionError
        title="What’s happened"
        error={history.error}
        onRetry={() => void history.refetch()}
      />
    );
  }
  const items = history.data?.items ?? [];
  const now = new Date();
  return (
    <Panel title="What’s happened" testID="subscription-history">
      {history.isPending ? <Skeleton className="h-16 w-full" /> : null}
      {!history.isPending && items.length === 0 ? <Text tone="muted">Nothing yet.</Text> : null}
      {items.length > 0 ? <FactList items={items.map((entry) => historyItem(entry, now))} /> : null}
    </Panel>
  );
}
