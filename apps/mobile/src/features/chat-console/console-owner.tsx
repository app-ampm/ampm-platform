import type { ConversationView } from "@ampm/core";
import { Select } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";

import { useConversationOwner } from "./use-conversation-owner";

/**
 * Who answers this chat (Admin-Inbox's "Owner"): a choice of the staff whose grants reach it, or of
 * nobody; for a role that may only read, the name.
 */
export function ConsoleOwner({ conversation }: { readonly conversation: ConversationView }) {
  const owner = useConversationOwner(conversation);
  if (!owner.canAssign)
    return (
      <FactRows
        isStacked
        items={[{ key: "owner", label: "Owner", value: conversation.assignee?.name ?? "Nobody" }]}
      />
    );
  return (
    <Select
      label="Owner"
      value={owner.ownerId}
      options={owner.options}
      onChange={owner.handTo}
      sheetTitle="Who answers this chat?"
      disabled={owner.isSaving}
      testID="console-assign"
    />
  );
}
