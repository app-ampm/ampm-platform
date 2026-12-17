import { useConversationContext } from "@ampm/api-client";
import { formatDay, formatDayRange, type ConversationContextView } from "@ampm/core";
import { Card, ListItem, QueryErrorState, Skeleton, Stack, StatusChip, Text } from "@ampm/ui";

import {
  accountStatusLabel,
  accountStatusTone,
  subscriptionStatusLabel,
  subscriptionStatusTone,
} from "@/features/accounts/accounts.format";
import { staffEnquiryBadge } from "@/features/consultancy-admin/consultancy-admin.format";

type Context = ConversationContextView;

/** The account's name and state, and its latest plan with when it ends. */
function AccountSection({ context }: { readonly context: Context }) {
  const { account, subscription } = context;
  return (
    <Stack gap={2}>
      <Text variant="eyebrow">Client</Text>
      <Text variant="heading">{account.name}</Text>
      <StatusChip
        label={accountStatusLabel(account.status)}
        tone={accountStatusTone(account.status)}
        size="sm"
      />
      {subscription ? (
        <Stack gap={1} testID="console-client-plan">
          <Text variant="label">{subscription.planName}</Text>
          <StatusChip
            label={subscriptionStatusLabel(subscription.status)}
            tone={subscriptionStatusTone(subscription.status)}
            size="sm"
          />
          {subscription.endsAt ? (
            <Text variant="caption">Ends {formatDay(subscription.endsAt)}</Text>
          ) : null}
        </Stack>
      ) : (
        <Text variant="bodySmall" tone="muted">
          No plan yet.
        </Text>
      )}
    </Stack>
  );
}

/** The account's latest hotel enquiries, each opening its staff page. */
function EnquiriesSection({
  context,
  onOpenEnquiry,
}: {
  readonly context: Context;
  readonly onOpenEnquiry: (id: string) => void;
}) {
  return (
    <Stack gap={1}>
      <Text variant="eyebrow">Hotel enquiries</Text>
      {context.enquiries.length === 0 ? (
        <Text variant="bodySmall" tone="muted">
          None yet.
        </Text>
      ) : (
        context.enquiries.map((enquiry) => {
          const badge = staffEnquiryBadge[enquiry.status];
          return (
            <ListItem
              key={enquiry.id}
              tone="plain"
              title={enquiry.hotelName}
              subtitle={formatDayRange(enquiry.dateFrom, enquiry.dateTo)}
              trailing={<StatusChip label={badge.label} tone={badge.tone} size="sm" />}
              showChevron
              onPress={() => onOpenEnquiry(enquiry.id)}
              className="border-t-0 px-0"
              testID={`console-client-enquiry-${enquiry.id}`}
            />
          );
        })
      )}
    </Stack>
  );
}

/**
 * TW-98's side panel: who the client is, their plan, and their latest hotel enquiries, so a reply has
 * its context (D-223). Names, states and dates only. "About" names the hotel the conversation is on.
 */
export function ConsoleClientPanel({
  conversationId,
  onOpenEnquiry,
}: {
  readonly conversationId: string;
  readonly onOpenEnquiry: (id: string) => void;
}) {
  const context = useConversationContext(conversationId);
  if (context.isPending)
    return (
      <Card testID="console-client-loading">
        <Skeleton className="h-24 w-full" />
      </Card>
    );
  if (context.isError) return <QueryErrorState error={context.error} onRetry={context.refetch} />;
  return (
    <Card testID="console-client-panel">
      <Stack gap={6}>
        <AccountSection context={context.data} />
        {context.data.hotel ? (
          <Stack gap={1}>
            <Text variant="eyebrow">About</Text>
            <Text variant="label">{context.data.hotel.name}</Text>
          </Stack>
        ) : null}
        <EnquiriesSection context={context.data} onOpenEnquiry={onOpenEnquiry} />
      </Stack>
    </Card>
  );
}
