import { useState, type ReactNode } from "react";

import { useMe, useNotificationTemplates } from "@ampm/api-client";
import type { NotificationTemplates } from "@ampm/core";
import {
  Columns,
  EmptyState,
  Icon,
  ListItem,
  Screen,
  Select,
  useLayoutAt,
  type SelectOption,
} from "@ampm/ui";
import { View } from "react-native";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";
import { StaysInView } from "@/components/stays-in-view";

import type { MessageListProps } from "./message-list";
import { MESSAGE_AREAS, messageName, type MessageArea } from "./message-names";
import { MessagePanel } from "./message-panel";
import { NotificationTemplateDetailSheet } from "./notification-template-detail-sheet";
import { NotificationTemplateEditSheet } from "./notification-template-edit-sheet";
import {
  messagesWith,
  templateEntries,
  templateLine,
  templateSummary,
  type TemplateEntry,
} from "./notification-templates.format";
import { SettingsHeader } from "./settings-header";
import { TemplatesGate } from "./templates-gate";

type AreaChoice = MessageArea | "all";

/** The groups that have a message in them, each with how many. */
function areaOptions(
  templates: NotificationTemplates,
  features: readonly string[],
): readonly SelectOption<AreaChoice>[] {
  return [{ area: "all", label: "All messages" } as const, ...MESSAGE_AREAS]
    .map(({ area, label }) => ({
      value: area,
      label,
      count: templateEntries(templates, area, features).length,
    }))
    .filter(({ count }) => count > 0)
    .map(({ value, label, count }) => ({
      value,
      label,
      description: count === 1 ? "One message" : `${count} messages`,
    }));
}

/** The messages on the page, the one open beside them marked; short rows where nothing stands beside them. */
function MessageRows({ entries, openKey, onOpen }: MessageListProps) {
  const isSplit = openKey !== undefined;
  if (!isSplit) {
    return (
      <RowList>
        {entries.map((entry, index) => (
          <PhoneRow
            key={entry.key}
            title={messageName(entry.key)}
            detail={templateLine(entry)}
            trailing={<Icon name="chevron-right" size="sm" tone="muted" />}
            press={{ onPress: () => onOpen(entry) }}
            label={templateSummary(entry.key, entry.template)}
            isFirst={index === 0}
            testID={`template-row-${entry.key}`}
          />
        ))}
      </RowList>
    );
  }
  return (
    <View className="-mx-3.5">
      <RowList>
        {entries.map((entry, index) => {
          const isOpen = entry.key === openKey;
          return (
            <ListItem
              key={entry.key}
              tone="plain"
              title={messageName(entry.key)}
              titleLines={2}
              subtitle={templateLine(entry)}
              showChevron={false}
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
      </RowList>
    </View>
  );
}

interface MessagesProps {
  readonly entries: readonly TemplateEntry[];
  readonly templates: NotificationTemplates;
  readonly canEdit: boolean;
}

/** The list, the open message beside it at a desk or in a sheet, and the editor. */
function Messages({ entries, templates, canEdit }: MessagesProps) {
  const isSplit = useLayoutAt("lg");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<TemplateEntry | null>(null);
  const open = entries.find((entry) => entry.key === openKey);
  const beside = isSplit ? (open ?? entries[0]) : undefined;
  const edit = (entry: TemplateEntry | undefined) =>
    canEdit && entry
      ? () => {
          setEditing(entry);
          if (!isSplit) setOpenKey(null);
        }
      : undefined;
  return (
    <>
      {entries.length === 0 ? (
        <EmptyState
          reason="noMatch"
          title="No message like that"
          description="Try one word of its name, or when it goes out."
        />
      ) : (
        <Columns ratios={[1, 1.04]} gap={8} testID="notification-templates-table">
          <MessageRows
            entries={entries}
            openKey={beside?.key}
            onOpen={(entry) => setOpenKey(entry.key)}
          />
          {beside ? (
            <StaysInView>
              <MessagePanel entry={beside} onEdit={edit(beside)} />
            </StaysInView>
          ) : null}
        </Columns>
      )}
      <NotificationTemplateDetailSheet
        entry={isSplit ? null : (open ?? null)}
        onClose={() => setOpenKey(null)}
        onEdit={edit(open)}
      />
      <NotificationTemplateEditSheet
        entry={editing}
        allTemplates={templates}
        onClose={() => setEditing(null)}
      />
    </>
  );
}

/**
 * The words of the messages AMPM sends, in the team's new look: a search and one pick over the list, and at a desk the
 * open message beside it, which stays in the window while the list moves.
 *
 *   <MessageTextsPage tabBar={<AppTabBar />} />
 */
export function MessageTextsPage({ tabBar }: { readonly tabBar?: ReactNode }) {
  const [area, setArea] = useState<AreaChoice>("all");
  const [words, setWords] = useState("");
  const query = useNotificationTemplates();
  const features = useMe().data?.features ?? [];
  const pick = query.data ? (
    <Select<AreaChoice>
      look="pill"
      label="Show"
      value={area}
      isOn={area !== "all"}
      options={areaOptions(query.data, features)}
      onChange={setArea}
      sheetTitle="Which messages"
      testID="template-areas"
    />
  ) : null;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SettingsHeader
          title="Message texts"
          subtitle="Written once here, sent by AMPM at the right moment"
          search={{
            label: "Find a message",
            words,
            onSearch: setWords,
            testID: "template-search",
          }}
          picks={pick}
        />
      }
    >
      <TemplatesGate query={query}>
        {(templates, canEdit) => (
          <Messages
            entries={messagesWith(templateEntries(templates, area, features), words)}
            templates={templates}
            canEdit={canEdit}
          />
        )}
      </TemplatesGate>
    </Screen>
  );
}
