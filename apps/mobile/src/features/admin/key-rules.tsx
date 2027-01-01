import { useConfigurations } from "@ampm/api-client";
import { Button, SectionError, Skeleton } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { toConfigEntries, type ConfigEntry } from "./configuration.format";
import { useRuleSheets } from "./rule-sheets";
import { ruleGroups, type RuleLine } from "./rules";

const TITLE = "Rules";

/** The few that people ask about, by the setting and the value they are kept under. */
const ASKED_ABOUT: readonly string[] = [
  "hotel.verification_policy.maxAgeDays",
  "demo.catalogue.maxDestinations",
  "demo.catalogue.maxHotelsPerDestination",
  "weddings.large_changes.seniorPercent",
];

const keyOf = ({ settingKey, path }: RuleLine): string => `${settingKey}.${path}`;

function Lines({ entries }: { readonly entries: readonly ConfigEntry[] }) {
  const { canChange, open, sheets } = useRuleSheets(entries);
  const lines = ruleGroups(entries).flatMap((group) => group.lines);
  const shown = lines.filter((line) => ASKED_ABOUT.includes(keyOf(line)));
  return (
    <>
      <FactRows
        isStacked
        items={shown.map((line) => ({
          key: keyOf(line),
          label: line.name,
          value: line.value,
          trailing: (
            <Button
              variant="secondary"
              size="sm"
              onPress={() => open(line.settingKey)}
              accessibilityLabel={`${canChange(line.settingKey) ? "Change" : "See"}: ${line.name}`}
              testID={`key-rule-${keyOf(line)}`}
            >
              {canChange(line.settingKey) ? "Change" : "See"}
            </Button>
          ),
        }))}
      />
      {sheets}
    </>
  );
}

/**
 * The few rules people ask about, with the value each has now, beside the list of settings (ASettings). The rest are on
 * the page of rules.
 *
 *   <KeyRules />
 */
export function KeyRules() {
  const link = usePageLink();
  const rules = useConfigurations();
  if (rules.isError) {
    return <SectionError title={TITLE} error={rules.error} onRetry={() => void rules.refetch()} />;
  }
  return (
    <Panel
      title={TITLE}
      trailing={
        <Button variant="link" size="sm" {...link("/admin/configuration")} testID="key-rules-all">
          All of them
        </Button>
      }
      testID="key-rules"
    >
      {rules.data ? (
        <Lines entries={toConfigEntries(rules.data)} />
      ) : (
        <Skeleton className="h-48 w-full rounded-md" testID="key-rules-loading" />
      )}
    </Panel>
  );
}
