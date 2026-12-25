import type { ReactNode } from "react";

import { Card, Columns, Screen, Stack, Text } from "@ampm/ui";

import type { ConfigEntry } from "./configuration.format";
import { useRuleSheets } from "./rule-sheets";
import { ruleGroups, type RuleGroup } from "./rules";
import { RulesGate } from "./rules-gate";
import { RulesPanel } from "./rules-panel";
import type { RuleGroupKey } from "./rules.words";
import { SettingsHeader } from "./settings-header";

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

/** The panels in two columns at a desk, and the sheet a rule opens: its form, or what it holds. */
function Rules({ entries }: { readonly entries: readonly ConfigEntry[] }) {
  const { canChange, open, sheets } = useRuleSheets(entries);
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
      {sheets}
    </>
  );
}

/**
 * The rules before the team's new look (Admin-Rules): every value as one line with its value on a button, in panels.
 * It goes when the old menu does.
 *
 *   <RulesOldPage tabBar={<AppTabBar />} />
 */
export function RulesOldPage({ tabBar }: { readonly tabBar?: ReactNode }) {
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
      <RulesGate>{(entries) => <Rules entries={entries} />}</RulesGate>
    </Screen>
  );
}
