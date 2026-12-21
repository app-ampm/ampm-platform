import { useAssignConversation, useChatAssignees, useMe } from "@ampm/api-client";
import type { ConversationView } from "@ampm/core";
import { useToast } from "@ampm/ui";

/** The choice that gives a chat back to nobody. */
export const NOBODY = "none";

/**
 * Who has taken a chat, and changing it (TW-98): the staff whose grants reach it, taking it oneself, and
 * handing it over. Only staff who may change it get the list; `canAssign` is false for a read-only role.
 *
 *   const owner = useConversationOwner(conversation);
 *   if (owner.canTake) return <Button onPress={owner.take}>I’ll take it</Button>;
 */
export function useConversationOwner(conversation: ConversationView) {
  const toast = useToast();
  const me = useMe().data;
  const assignees = useChatAssignees(conversation.id);
  const assign = useAssignConversation();
  const myId = me?.principal.type === "staff" ? me.principal.userId : null;
  const set = (assignedUserId: string | null): void =>
    assign.mutate(
      { id: conversation.id, assignedUserId },
      { onError: () => toast.show({ title: "That didn’t save. Try again.", tone: "danger" }) },
    );
  return {
    canAssign: assignees.isSuccess,
    canTake: assignees.isSuccess && conversation.assignee === null && myId !== null,
    ownerId: conversation.assignee?.id ?? NOBODY,
    options: [
      { value: NOBODY, label: "Nobody" },
      ...(assignees.data?.items ?? []).map(({ id, name }) => ({ value: id, label: name })),
    ],
    take: () => set(myId),
    handTo: (id: string) => set(id === NOBODY ? null : id),
    isSaving: assign.isPending,
  };
}
