import { useAssignConversation, useChatAssignees, useMe } from "@ampm/api-client";
import type { ConversationView } from "@ampm/core";
import { Button, Row, Select, useToast } from "@ampm/ui";

const NOBODY = "none";

/**
 * Assign and transfer (TW-98): "Take it" while nobody holds the conversation, and the holder chosen
 * from the staff whose grants reach it (or nobody). Shown only to staff who may change it: the list
 * of assignees is refused to a read-only role, and then nothing shows.
 */
export function ConsoleAssign({ conversation }: { readonly conversation: ConversationView }) {
  const toast = useToast();
  const me = useMe().data;
  const assignees = useChatAssignees(conversation.id);
  const assign = useAssignConversation();
  if (!assignees.isSuccess) return null;
  const set = (assignedUserId: string | null): void =>
    assign.mutate(
      { id: conversation.id, assignedUserId },
      { onError: () => toast.show({ title: "Could not change who holds it", tone: "danger" }) },
    );
  const myId = me?.principal.type === "staff" ? me.principal.userId : null;
  const options = [
    { value: NOBODY, label: "Nobody" },
    ...assignees.data.items.map((person) => ({ value: person.id, label: person.name })),
  ];
  return (
    <Row gap={2} align="center" wrap testID="console-assign">
      {conversation.assignee === null && myId ? (
        <Button
          size="sm"
          variant="secondary"
          loading={assign.isPending}
          onPress={() => set(myId)}
          testID="console-take"
        >
          Take it
        </Button>
      ) : null}
      <Select
        label="Held by"
        value={conversation.assignee?.id ?? NOBODY}
        options={options}
        onChange={(value) => set(value === NOBODY ? null : value)}
        sheetTitle="Hand this conversation to"
        disabled={assign.isPending}
      />
    </Row>
  );
}
