import { useGuestMessages } from "@ampm/api-client";
import type { Household } from "@ampm/core";
import { LoadMore, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { HouseholdLink } from "@/features/guest-help/household-link";
import { MessageRows } from "@/features/guest-messages/message-rows";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";

export interface HouseholdSendingPanelProps {
  readonly household: Household;
}

/** What this household was sent, the newest first. */
function Messages({ household: { id: householdId, projectId } }: HouseholdSendingPanelProps) {
  const messages = useGuestMessages(projectId, { householdId });
  if (messages.isPending)
    return <Skeleton className="h-16 w-full" testID="household-sent-loading" />;
  if (messages.isError) {
    return (
      <SectionError title="What they were sent" error={messages.error} onRetry={messages.refetch} />
    );
  }
  return (
    <Stack gap={2} testID="household-sent">
      <Text weight="semibold" tone="primary">
        What they were sent
      </Text>
      {messages.items.length === 0 ? (
        <Text tone="muted" className="text-md">
          Nothing yet.
        </Text>
      ) : (
        <MessageRows projectId={projectId} messages={messages.items} by="invitation" />
      )}
      <LoadMore
        hasMore={messages.hasMore}
        loading={messages.isLoadingMore}
        failed={messages.loadMoreError}
        onLoadMore={messages.loadMore}
      />
    </Stack>
  );
}

/**
 * On a household's page (TW-51): the link they answer from, and every message they were sent. Each half shows only to
 * whoever may read it.
 *
 *   <HouseholdSendingPanel household={household} />
 */
export function HouseholdSendingPanel({ household }: HouseholdSendingPanelProps) {
  const { links, messages } = useGuestPermissions();
  if (!links.canMake && !messages.canRead) return null;
  return (
    <Panel title="Link and messages" testID="household-sending">
      <Stack gap={4.5}>
        {links.canMake ? (
          <HouseholdLink projectId={household.projectId} household={household} />
        ) : null}
        {messages.canRead ? <Messages household={household} /> : null}
      </Stack>
    </Panel>
  );
}
