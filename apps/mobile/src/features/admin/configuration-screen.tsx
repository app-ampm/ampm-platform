import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useConfigurations, useStaffAccess } from "@ampm/api-client";
import type { ConfigView } from "@ampm/core";
import { Card, Columns, EmptyState, QueryErrorState, Screen, Stack, Text } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { ConfigurationDetailSheet } from "./configuration-detail-sheet";
import { ConfigurationEditSheet } from "./configuration-edit-sheet";
import { isEditableConfigKey } from "./configuration.edit";
import { toConfigEntries, type ConfigEntry } from "./configuration.format";
import { RowsLoading } from "./rows-loading";
import { ruleGroups, type RuleGroup } from "./rules";
import { RulesPanel } from "./rules-panel";
import type { RuleGroupKey } from "./rules.words";
import { SettingsHeader } from "./settings-header";

/** The capability a Super Admin needs to change a rule; Finance may read them but not write. */
const CONFIG_UPDATE_PERMISSION = "admin.configurations.update";

/** The panels at the right at a desk; the rest stand at the left. */
const AT_THE_RIGHT: readonly RuleGroupKey[] = ["money", "form"];

/** AMPM's own promise (A-8): it is the code's, so there is nothing here to change. */
function AadhaarCard() {
  return (
    <Card tone="gold" className="gap-2.5 rounded-xl p-4.5 md:rounded-3xl md:px-7 md:py-6">
      <Text variant="heading" accessibilityRole="header" className="text-2xl md:text-3xl">
        We never take Aadhaar
      </Text>
      <Text weight="semibold" className="md:text-lg">
        Passport, voter ID or driving licence only, and only when a hotel asks for it. This rule
        can’t be turned off.
      </Text>
    </Card>
  );
}

interface RulesProps {
  readonly entries: readonly ConfigEntry[];
  readonly canEdit: boolean;
}

/** The panels in two columns at a desk, and the sheet a rule opens: its form, or what it holds. */
function Rules({ entries, canEdit }: RulesProps) {
  const [editing, setEditing] = useState<ConfigEntry | null>(null);
  const [reading, setReading] = useState<ConfigEntry | null>(null);
  const canChange = (key: string): boolean => canEdit && isEditableConfigKey(key);
  const open = (key: string): void => {
    const entry = entries.find((candidate) => candidate.key === key) ?? null;
    if (canChange(key)) setEditing(entry);
    else setReading(entry);
  };
  const panel = (group: RuleGroup) => (
    <RulesPanel key={group.key} group={group} canChange={canChange} onOpen={open} />
  );
  const groups = ruleGroups(entries);
  return (
    <>
      <Columns align="start" testID="configuration-table">
        <Stack gap={4.5}>
          {groups.filter((group) => !AT_THE_RIGHT.includes(group.key)).map(panel)}
        </Stack>
        <Stack gap={4.5}>
          {groups.filter((group) => AT_THE_RIGHT.includes(group.key)).map(panel)}
          <AadhaarCard />
        </Stack>
      </Columns>
      <ConfigurationDetailSheet entry={reading} onClose={() => setReading(null)} />
      <ConfigurationEditSheet entry={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function ConfigurationBody({ query }: { readonly query: UseQueryResult<ConfigView[]> }) {
  const goToSignIn = useGoToSignIn();
  const canEdit = useStaffAccess().holds(CONFIG_UPDATE_PERMISSION);
  if (query.isPending) return <RowsLoading testID="configuration-loading" />;
  if (query.isError) {
    return (
      <QueryErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to see the rules",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  const entries = toConfigEntries(query.data);
  if (entries.length === 0) {
    return <EmptyState title="No rules yet" description="The limits AMPM works by show here." />;
  }
  return <Rules entries={entries} canEdit={canEdit} />;
}

export interface ConfigurationScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * The rules AMPM works by (Admin-Rules): every value that is a setting, not code, as one line with its
 * value on a button. The Super Admin changes one there; Finance opens it to read (the server decides, by
 * `admin.configurations.read` and `.update`). The messages have their own page.
 *
 *   <ConfigurationScreen tabBar={<AppTabBar />} />
 */
export function ConfigurationScreen({ tabBar }: ConfigurationScreenProps) {
  const configurations = useConfigurations();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SettingsHeader
          title="Rules"
          subtitle="The limits AMPM works by. Every change here is kept in the history."
        />
      }
    >
      <ConfigurationBody query={configurations} />
    </Screen>
  );
}
