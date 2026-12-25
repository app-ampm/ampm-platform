import { use, useState, type ReactNode } from "react";

import { useMe, useNotificationTemplates } from "@ampm/api-client";
import type { NotificationTemplates } from "@ampm/core";
import { Columns, FilterChip, Row, Screen, Stack, useLayoutAt } from "@ampm/ui";

import { TeamLookContext } from "@/navigation/team-look";

import { MessageList } from "./message-list";
import { MESSAGE_AREAS, type MessageArea } from "./message-names";
import { MessagePanel } from "./message-panel";
import { MessageTextsPage } from "./message-texts-page";
import { NotificationTemplateDetailSheet } from "./notification-template-detail-sheet";
import { NotificationTemplateEditSheet } from "./notification-template-edit-sheet";
import { templateEntries, type TemplateEntry } from "./notification-templates.format";
import { SettingsHeader } from "./settings-header";
import { TemplatesGate } from "./templates-gate";

type AreaChoice = MessageArea | "all";

interface AreaChipsProps {
  readonly templates: NotificationTemplates;
  /** The switched parts of AMPM that are on; the messages of the others are not listed. */
  readonly features: readonly string[];
  readonly area: AreaChoice;
  readonly onArea: (area: AreaChoice) => void;
}

/** The groups that have a message in them, with how many each has. */
function AreaChips({ templates, features, area, onArea }: AreaChipsProps) {
  const areas = [{ area: "all", label: "All messages" } as const, ...MESSAGE_AREAS]
    .map((option) => ({
      ...option,
      count: templateEntries(templates, option.area, features).length,
    }))
    .filter((option) => option.count > 0);
  return (
    <Row gap={2} wrap testID="template-areas">
      {areas.map((option) => (
        <FilterChip
          key={option.area}
          label={option.label}
          count={option.count}
          selected={area === option.area}
          onPress={() => onArea(option.area)}
          testID={`template-area-${option.area}`}
        />
      ))}
    </Row>
  );
}

interface MessagesProps {
  readonly templates: NotificationTemplates;
  readonly canEdit: boolean;
}

/** The list, the open message beside it at a desk or in a sheet, and the editor. */
function Messages({ templates, canEdit }: MessagesProps) {
  const isSplit = useLayoutAt("lg");
  const [area, setArea] = useState<AreaChoice>("all");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<TemplateEntry | null>(null);
  const features = useMe().data?.features ?? [];
  const entries = templateEntries(templates, area, features);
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
    <Stack gap={4.5}>
      <AreaChips templates={templates} features={features} area={area} onArea={setArea} />
      <Columns align="start" ratios={[1, 1.04]}>
        <MessageList
          entries={entries}
          openKey={beside?.key}
          onOpen={(entry) => setOpenKey(entry.key)}
        />
        {beside ? <MessagePanel entry={beside} onEdit={edit(beside)} /> : null}
      </Columns>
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
    </Stack>
  );
}

export interface NotificationTemplatesScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/** The page before the team's new look: the groups as chips over two cards. It goes when the old menu does. */
function OldPage({ tabBar }: NotificationTemplatesScreenProps) {
  const query = useNotificationTemplates();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SettingsHeader
          title="Messages we send"
          subtitle="Written once here, sent by AMPM at the right moment"
        />
      }
    >
      <TemplatesGate query={query}>
        {(templates, canEdit) => <Messages templates={templates} canEdit={canEdit} />}
      </TemplatesGate>
    </Screen>
  );
}

/**
 * The messages AMPM sends (Admin-Messages, TW-94): each one's words, how it goes out and when. At a desk
 * the open message stands beside the list; below it opens in a sheet. The Super Admin changes the words;
 * Finance reads them (the server decides, by `admin.configurations.read` and `.update`).
 *
 *   <NotificationTemplatesScreen tabBar={<AppTabBar />} />
 */
export function NotificationTemplatesScreen({ tabBar }: NotificationTemplatesScreenProps) {
  const isNewLook = use(TeamLookContext) !== null;
  return isNewLook ? <MessageTextsPage tabBar={tabBar} /> : <OldPage tabBar={tabBar} />;
}
