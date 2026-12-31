import { Button, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { MessageContent } from "./message-content";
import { messageName, messageWhen } from "./message-names";
import type { TemplateEntry } from "./notification-templates.format";

export interface MessagePanelProps {
  readonly entry: TemplateEntry;
  /** Present only for a Super Admin; opens the editor. */
  readonly onEdit?: (() => void) | undefined;
}

/**
 * The open message beside the list, at a desk (AMessages2): when it goes out, what it says, and the button that
 * changes it.
 *
 *   <MessagePanel entry={open} onEdit={edit} />
 */
export function MessagePanel({ entry, onEdit }: MessagePanelProps) {
  const when = messageWhen(entry.key);
  return (
    <Panel title={messageName(entry.key)} testID="notification-template-detail">
      {when ? <Text className="text-md">{`${when}.`}</Text> : null}
      <MessageContent key={entry.key} entry={entry} />
      {onEdit ? (
        <Button
          fullWidth
          onPress={onEdit}
          className="mt-3"
          testID="notification-template-edit-open"
        >
          Change the words
        </Button>
      ) : null}
    </Panel>
  );
}
