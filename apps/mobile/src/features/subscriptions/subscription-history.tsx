import { useSubscriptionHistory } from "@ampm/api-client";
import type { SubscriptionHistoryEntry } from "@ampm/core";
import {
  NumberedList,
  Section,
  SectionError,
  Skeleton,
  Text,
  type NumberedListItem,
} from "@ampm/ui";

import { historyDetail, historyTitle } from "./subscriptions.format";

const TITLE = "What’s happened";

function historyItem(entry: SubscriptionHistoryEntry, now: Date): NumberedListItem {
  return { key: entry.id, title: historyTitle(entry), detail: historyDetail(entry, now) };
}

/**
 * What has happened to the plan, newest first, with when, who did it and why (TW-14, D-216).
 *
 *   <SubscriptionHistory subscriptionId={id} />
 */
export function SubscriptionHistory({ subscriptionId }: { readonly subscriptionId: string }) {
  const history = useSubscriptionHistory(subscriptionId);
  if (history.isError) {
    return (
      <SectionError title={TITLE} error={history.error} onRetry={() => void history.refetch()} />
    );
  }
  const items = history.data?.items ?? [];
  const now = new Date();
  return (
    <Section title={TITLE} testID="subscription-history">
      {history.isPending ? <Skeleton className="h-17 w-full rounded-md" /> : null}
      {!history.isPending && items.length === 0 ? <Text tone="muted">Nothing yet.</Text> : null}
      {items.length > 0 ? (
        <NumberedList items={items.map((entry) => historyItem(entry, now))} />
      ) : null}
    </Section>
  );
}
