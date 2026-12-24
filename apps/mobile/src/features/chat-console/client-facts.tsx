import { isFeatureOn, useMe, useStaffAccess, useWedding } from "@ampm/api-client";
import {
  formatDay,
  WEDDINGS_FEATURE,
  type ConversationContextView,
  type ConversationView,
} from "@ampm/core";
import { Button, Stack } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { subscriptionStatusLabel } from "@/features/accounts/accounts.format";
import { weddingDays, weddingHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { ConsoleOwner } from "./console-owner";

/** Reading a client's account (`/leads/accounts/[id]`), for the way there from a chat. */
const ACCOUNT_KEY = "crm.accounts.read";
/** Reading a wedding, for whoever may: the server answers for the ones that are theirs. */
const WEDDING_KEY = "projects.wedding_projects.read";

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
 * The wedding the chat is about (D-315), for one who may read it. Quiet for anyone else, and while it loads:
 * the chat needs no wedding to be answered.
 */
function useWeddingFact(projectId: string | null): readonly FactRow[] {
  const link = usePageLink();
  const canRead = useStaffAccess().holds(WEDDING_KEY);
  const isOn = isFeatureOn(useMe().data, WEDDINGS_FEATURE);
  const enabled = projectId !== null && canRead && isOn;
  const wedding = useWedding(projectId ?? "", { enabled }).data;
  if (!wedding) return [];
  return [
    {
      key: "wedding",
      label: "Wedding",
      value: wedding.name,
      detail: weddingDays(wedding),
      trailing: (
        <Button
          variant="secondary"
          size="sm"
          {...link(weddingHref(wedding.id))}
          accessibilityLabel={`Open ${wedding.name}`}
          testID="console-open-wedding"
        >
          Open
        </Button>
      ),
    },
  ];
}

/**
 * Who the client is, so a reply has its context (Admin-Inbox's paper card, D-223): their plan, the hotel
 * and the wedding the chat is about, who answers it, and the way to their account. Names, states and dates only.
 */
export function ClientFacts({
  conversation,
  context,
}: {
  readonly conversation: ConversationView;
  readonly context: ConversationContextView;
}) {
  const link = usePageLink();
  const canOpen = useStaffAccess().holds(ACCOUNT_KEY);
  const weddingFact = useWeddingFact(conversation.projectId);
  return (
    <Stack gap={3}>
      <FactRows
        isStacked
        items={[...factsOf(context), ...weddingFact]}
        testID="console-client-plan"
      />
      <ConsoleOwner conversation={conversation} />
      {canOpen ? (
        <Button
          variant="ink"
          size="sm"
          fullWidth
          {...link(`/leads/accounts/${context.account.id}`)}
          testID="console-open-account"
        >
          Open their account
        </Button>
      ) : null}
    </Stack>
  );
}
