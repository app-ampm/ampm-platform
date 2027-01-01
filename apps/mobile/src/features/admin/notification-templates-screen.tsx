import { useState, type ReactNode } from "react";

import { useMe, useNotificationTemplates } from "@ampm/api-client";
import type { NotificationTemplates } from "@ampm/core";
import {
  Columns,
  EmptyState,
  Screen,
  Section,
  Select,
  Stack,
  useLayoutAt,
  type SelectOption,
} from "@ampm/ui";

import { OpenRow } from "@/components/open-row";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { StaysInView } from "@/components/stays-in-view";

import { MESSAGE_AREAS, messageArea, messageName, type MessageArea } from "./message-names";
import { MessagePanel } from "./message-panel";
import { NotificationTemplateDetailSheet } from "./notification-template-detail-sheet";
import { NotificationTemplateEditSheet } from "./notification-template-edit-sheet";
import {
  definedChannels,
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

interface MessageRowsProps {
  readonly entries: readonly TemplateEntry[];
  /** The message open beside the list, at a desk. */
  readonly openKey: string | undefined;
  readonly onOpen: (entry: TemplateEntry) => void;
}

/** The top one of the list, which stands open until another is pressed. */
const firstShown = (entries: readonly TemplateEntry[]): TemplateEntry | undefined =>
  MESSAGE_AREAS.flatMap(({ area }) => entries.filter(({ key }) => messageArea(key) === area))[0];

/** The messages under the name of their group, each with how and when it goes out; the open one is marked. */
function MessageRows({ entries, openKey, onOpen }: MessageRowsProps) {
  return (
    <Stack gap={12} testID="message-groups">
      {MESSAGE_AREAS.map(({ area, label }) => {
        const mine = entries.filter(({ key }) => messageArea(key) === area);
        if (mine.length === 0) return null;
        return (
          <Section key={area} title={label}>
            <RowList>
              {mine.map((entry) => (
                <OpenRow
                  key={entry.key}
                  title={messageName(entry.key)}
                  subtitle={templateLine(entry)}
                  trailing={
                    definedChannels(entry.template).length > 0 ? undefined : (
                      <StatusMark tone="danger" label="Not sent" />
                    )
                  }
                  isOpen={entry.key === openKey}
                  onPress={() => onOpen(entry)}
                  accessibilityLabel={templateSummary(entry.key, entry.template)}
                  testID={`template-row-${entry.key}`}
                />
              ))}
            </RowList>
          </Section>
        );
      })}
    </Stack>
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
  const beside = isSplit ? (open ?? firstShown(entries)) : undefined;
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
        <Columns ratios={[1.2, 1]} gap={12} testID="notification-templates-table">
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

export interface NotificationTemplatesScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * The messages AMPM sends (AMessages2, TW-94): each one's words, how it goes out and when, under the name of its group,
 * with a search and one pick over the list. At a desk the open message stands beside the list and stays in the window
 * while that moves; below it opens in a sheet. The Super Admin changes the words; Finance reads them (the server
 * decides, by `admin.configurations.read` and `.update`).
 *
 *   <NotificationTemplatesScreen tabBar={<AppTabBar />} />
 */
export function NotificationTemplatesScreen({ tabBar }: NotificationTemplatesScreenProps) {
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
