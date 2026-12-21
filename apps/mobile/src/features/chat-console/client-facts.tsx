import { useRouter } from "expo-router";

import { useStaffAccess } from "@ampm/api-client";
import { formatDay, type ConversationContextView, type ConversationView } from "@ampm/core";
import { Button, Stack } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { subscriptionStatusLabel } from "@/features/accounts/accounts.format";

import { ConsoleOwner } from "./console-owner";

/** Reading a client's account (`/leads/accounts/[id]`), for the way there from a chat. */
const ACCOUNT_KEY = "crm.accounts.read";

/** "Open, ends 10 Jan 2027": where the plan stands. */
function planDetail(plan: NonNullable<ConversationContextView["subscription"]>): string {
  const status = subscriptionStatusLabel(plan.status);
  return plan.endsAt ? `${status}, ends ${formatDay(plan.endsAt)}` : status;
}

function factsOf({ subscription, hotel }: ConversationContextView): readonly FactRow[] {
  const facts: FactRow[] = [
    {
      key: "plan",
      label: "Plan",
      value: subscription?.planName ?? "No plan yet",
      detail: subscription ? planDetail(subscription) : undefined,
    },
  ];
  if (hotel) facts.push({ key: "hotel", label: "Asking about", value: hotel.name });
  return facts;
}

/**
 * Who the client is, so a reply has its context (Admin-Inbox's paper card, D-223): their plan, the hotel
 * the chat is about, who answers it, and the way to their account. Names, states and dates only.
 */
export function ClientFacts({
  conversation,
  context,
}: {
  readonly conversation: ConversationView;
  readonly context: ConversationContextView;
}) {
  const router = useRouter();
  const canOpen = useStaffAccess().holds(ACCOUNT_KEY);
  return (
    <Stack gap={3}>
      <FactRows isStacked items={factsOf(context)} testID="console-client-plan" />
      <ConsoleOwner conversation={conversation} />
      {canOpen ? (
        <Button
          variant="ink"
          size="sm"
          fullWidth
          onPress={() => router.push(`/leads/accounts/${context.account.id}`)}
          testID="console-open-account"
        >
          Open their account
        </Button>
      ) : null}
    </Stack>
  );
}
