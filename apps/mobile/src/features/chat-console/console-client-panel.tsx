import { useConversationContext } from "@ampm/api-client";
import type { ConversationContextView, ConversationView } from "@ampm/core";
import { QueryErrorState, Sheet, Skeleton, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { ClientEnquiries } from "./client-enquiries";
import { ClientFacts } from "./client-facts";
import type { ConsoleThreadState } from "./console-composer";
import { ConversationActions } from "./conversation-actions";

interface PartsProps {
  readonly conversation: ConversationView;
  readonly context: ConversationContextView;
  readonly thread: ConsoleThreadState;
}

/** Beside the chat at a desk (Admin-Inbox): who they are on paper, then their enquiries on night. */
function SideCards({ conversation, context, thread }: PartsProps) {
  return (
    <Stack gap={3.5} testID="console-client-panel">
      <Panel title={context.account.name}>
        <ClientFacts conversation={conversation} context={context} />
      </Panel>
      <Panel title="Their enquiries" tone="night">
        <ClientEnquiries enquiries={context.enquiries} />
      </Panel>
      <ConversationActions conversation={conversation} thread={thread} />
    </Stack>
  );
}

/** The same in one column, on a sheet's paper. */
function SheetParts({ conversation, context, thread }: PartsProps) {
  return (
    <Stack gap={5} testID="console-client-panel">
      <ClientFacts conversation={conversation} context={context} />
      <Stack gap={1}>
        <Text variant="heading" accessibilityRole="header" className="text-xl">
          Their enquiries
        </Text>
        <ClientEnquiries enquiries={context.enquiries} />
      </Stack>
      <ConversationActions conversation={conversation} thread={thread} />
    </Stack>
  );
}

export interface ConsoleClientPanelProps {
  readonly thread: ConsoleThreadState;
  /** `cards` beside the chat at a desk; `sheet` for the inside of a sheet. */
  readonly look: "cards" | "sheet";
}

/**
 * Who the client is, their plan, who answers, their latest hotel enquiries, and what the chat may
 * become (TW-98's side panel, D-223). Nothing until the chat itself is here.
 */
export function ConsoleClientPanel({ thread, look }: ConsoleClientPanelProps) {
  const conversation = thread.conversation.data;
  const context = useConversationContext(conversation?.id ?? null);
  if (!conversation || context.isPending)
    return (
      <Stack gap={3.5} testID="console-client-loading">
        <Skeleton className="h-64 w-full rounded-3xl" />
        <Skeleton className="h-40 w-full rounded-3xl" />
      </Stack>
    );
  if (context.isError) return <QueryErrorState error={context.error} onRetry={context.refetch} />;
  const parts = { conversation, context: context.data, thread };
  return look === "cards" ? <SideCards {...parts} /> : <SheetParts {...parts} />;
}

/** The panel in a sheet, for a phone and a narrower desk. Whoever is chosen to answer, answers at once. */
export function ConsoleClientSheet({
  thread,
  open,
  onClose,
}: {
  readonly thread: ConsoleThreadState;
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={thread.conversation.data?.accountName ?? "The client"}
      asksBeforeClosing={false}
      testID="console-client-sheet"
    >
      {open ? <ConsoleClientPanel thread={thread} look="sheet" /> : null}
    </Sheet>
  );
}
