import { Button, Sheet, Stack, Text } from "@ampm/ui";

import { MessageContent } from "./message-content";
import { messageName, messageWhen } from "./message-names";
import type { TemplateEntry } from "./notification-templates.format";

export interface NotificationTemplateDetailSheetProps {
  readonly entry: TemplateEntry | null;
  readonly onClose: () => void;
  /** Present only for a Super Admin; opens the editor. */
  readonly onEdit?: (() => void) | undefined;
}

/**
 * One message in full, where there is no room for it beside the list: when it goes out and what it says.
 * A Super Admin can change its words from here (`onEdit`, `admin.configurations.update`); Finance and the
 * other readers get no button, and the server refuses them either way.
 *
 *   <NotificationTemplateDetailSheet entry={open} onClose={close} onEdit={edit} />
 */
export function NotificationTemplateDetailSheet({
  entry,
  onClose,
  onEdit,
}: NotificationTemplateDetailSheetProps) {
  const when = entry ? messageWhen(entry.key) : null;
  return (
    <Sheet
      open={entry !== null}
      onClose={onClose}
      title={entry ? messageName(entry.key) : "Message"}
      size="full"
      testID="notification-template-detail"
      footer={
        onEdit ? (
          <Button fullWidth onPress={onEdit} testID="notification-template-edit-open">
            Change the words
          </Button>
        ) : undefined
      }
    >
      {entry ? (
        <Stack gap={4}>
          {when ? <Text tone="muted">{when}</Text> : null}
          <MessageContent key={entry.key} entry={entry} />
        </Stack>
      ) : null}
    </Sheet>
  );
}
