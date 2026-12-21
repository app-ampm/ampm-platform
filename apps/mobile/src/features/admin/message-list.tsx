import { Card, ListItem } from "@ampm/ui";

import { messageName } from "./message-names";
import { templateLine, templateSummary, type TemplateEntry } from "./notification-templates.format";

export interface MessageListProps {
  readonly entries: readonly TemplateEntry[];
  /** The message open beside the list, at a desk. */
  readonly openKey: string | undefined;
  readonly onOpen: (entry: TemplateEntry) => void;
}

/**
 * The messages AMPM sends (Admin-Messages), on paper: each one's name, how it goes out and when. The one
 * open beside the list stands on the inset shade.
 *
 *   <MessageList entries={entries} openKey={open?.key} onOpen={setOpen} />
 */
export function MessageList({ entries, openKey, onOpen }: MessageListProps) {
  return (
    <Card
      tone="paper"
      padding="none"
      className="p-2.5 md:rounded-3xl md:px-3.5 md:py-5"
      testID="notification-templates-table"
    >
      {entries.map((entry, index) => {
        const isOpen = entry.key === openKey;
        return (
          <ListItem
            key={entry.key}
            tone="plain"
            title={messageName(entry.key)}
            titleLines={2}
            subtitle={templateLine(entry)}
            showChevron={openKey === undefined}
            onPress={() => onOpen(entry)}
            accessibilityLabel={templateSummary(entry.key, entry.template)}
            className={
              isOpen
                ? "rounded-lg border-transparent bg-surface-inset px-3.5"
                : index === 0
                  ? "border-transparent px-3.5"
                  : "px-3.5"
            }
            testID={`template-row-${entry.key}`}
          />
        );
      })}
    </Card>
  );
}
