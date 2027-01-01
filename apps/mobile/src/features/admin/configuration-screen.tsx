import { useCallback, useState, type ReactNode } from "react";
import { View } from "react-native";

import { useConfigurations } from "@ampm/api-client";
import { Button, Columns, EmptyState, Screen, Section, Stack, useLayoutAt } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";
import { NotePanel } from "@/components/note-panel";
import { RowList } from "@/components/row-list";
import { StaysInView } from "@/components/stays-in-view";
import { useListTop } from "@/components/use-list-top";

import { toConfigEntries, type ConfigEntry } from "./configuration.format";
import { RuleKindChips, RuleKindList } from "./rule-kinds";
import { RuleRow } from "./rule-row";
import { useRuleSheets, type RuleSheets } from "./rule-sheets";
import { ruleGroups, type RuleGroup, type RuleLine } from "./rules";
import {
  isUnset,
  ruleKinds,
  rulesOfKind,
  rulesWith,
  unsetRules,
  type RuleKind,
  type UnsetRules,
} from "./rules.find";
import { RulesGate } from "./rules-gate";
import { SettingsHeader } from "./settings-header";
import { useWhoCanChange } from "./use-can-change-rule";

interface UnsetBannerProps {
  readonly unset: UnsetRules;
  readonly onSet: () => void;
}

/** The gold band: which rules still need a value, and the way to them, or to the form of the only one. */
function UnsetBanner({ unset, onSet }: UnsetBannerProps) {
  return (
    <ActionBanner
      icon="alert-circle"
      title={unset.title}
      action={
        <Button size="sm" onPress={onSet} testID="rules-unset-open">
          {unset.lines.length === 1 ? "Set it" : "Show them"}
        </Button>
      }
      testID="rules-unset"
    >
      {unset.names}
    </ActionBanner>
  );
}

interface GroupsProps extends Pick<RuleSheets, "canChange" | "open"> {
  readonly groups: readonly RuleGroup[];
}

/** The rules under the name of their kind. */
function Groups({ groups, canChange, open }: GroupsProps) {
  if (groups.length === 0) {
    return (
      <EmptyState
        reason="noMatch"
        title="No rule like that"
        description="Try one word of it, like “days” or “photos”."
        testID="rules-none"
      />
    );
  }
  return (
    <Stack gap={12}>
      {groups.map((group) => (
        <Section key={group.key} title={group.title} testID={`rules-${group.key}`}>
          <RowList>
            {group.lines.map((line) => (
              <RuleRow
                key={`${line.settingKey}.${line.path}`}
                line={line}
                canChange={canChange(line.settingKey)}
                onOpen={() => open(line.settingKey)}
              />
            ))}
          </RowList>
        </Section>
      ))}
    </Stack>
  );
}

/** Who may change them, and AMPM's own promise (A-8): that one is the code's, so there is nothing here to change. */
function Notes() {
  return (
    <>
      <NotePanel
        icon="users"
        title="Who can change them"
        text={useWhoCanChange()}
        testID="rules-who"
      />
      <NotePanel
        icon="lock"
        title="We never take Aadhaar"
        text="Passport, voter ID or driving licence only, and only when a hotel asks for it. This rule can’t be turned off."
      />
    </>
  );
}

interface RulesProps {
  readonly entries: readonly ConfigEntry[];
  readonly words: string;
  readonly kind: RuleKind;
  readonly onKind: (kind: RuleKind) => void;
}

function Rules({ entries, words, kind, onKind }: RulesProps) {
  const hasRoomBeside = useLayoutAt("xl");
  const { canChange, open, sheets } = useRuleSheets(entries);
  const all = ruleGroups(entries);
  const found = rulesWith(all, words);
  const needsValue = (line: RuleLine): boolean => canChange(line.settingKey) && isUnset(line);
  const unset = unsetRules(all, needsValue);
  // Once the last one has its value, the page is back to every rule.
  const shown = kind === "unset" && !unset ? "all" : kind;
  const top = useListTop(shown);
  const kinds = { kinds: ruleKinds(found, needsValue), value: shown, onChange: onKind };
  const [first] = unset?.lines ?? [];
  const setIt = (): void => {
    if (unset?.lines.length === 1 && first) open(first.settingKey);
    else onKind("unset");
  };
  return (
    <Stack gap={5} testID="configuration-table">
      {unset && shown === "all" && words === "" ? (
        <UnsetBanner unset={unset} onSet={setIt} />
      ) : null}
      {hasRoomBeside ? null : <RuleKindChips {...kinds} />}
      <Columns ratios={[2, 1]} at="xl" gap={12}>
        <View ref={top} className="gap-9 web:scroll-mt-6">
          <Groups
            groups={rulesOfKind(found, shown, needsValue)}
            canChange={canChange}
            open={open}
          />
          {hasRoomBeside ? null : (
            <View className="gap-6">
              <Notes />
            </View>
          )}
        </View>
        {hasRoomBeside ? (
          <StaysInView>
            <View className="gap-8 pl-3">
              <RuleKindList {...kinds} />
              <View className="gap-6">
                <Notes />
              </View>
            </View>
          </StaysInView>
        ) : null}
      </Columns>
      {sheets}
    </Stack>
  );
}

/** "68 limits AMPM works by", once they are there. */
function useRulesLine(): string {
  const { data } = useConfigurations();
  const count = data
    ? ruleGroups(toConfigEntries(data)).reduce((sum, { lines }) => sum + lines.length, 0)
    : 0;
  return `${count > 0 ? `The ${count}` : "The"} limits AMPM works by. Every change is kept in the history.`;
}

export interface ConfigurationScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * The rules AMPM works by (ARules): every value that is a setting, not code, as one line with its value, the kinds of
 * rule beside them, and a search that looks in all of them. What has no value yet is said first. The Super Admin changes
 * one here; Finance opens it to read (the server decides, by `admin.configurations.read` and `.update`).
 *
 *   <ConfigurationScreen tabBar={<AppTabBar />} />
 */
export function ConfigurationScreen({ tabBar }: ConfigurationScreenProps) {
  const [words, setWords] = useState("");
  const [kind, setKind] = useState<RuleKind>("all");
  // A search looks in every kind, whichever was on show.
  const search = useCallback((next: string) => {
    setWords(next);
    if (next) setKind("all");
  }, []);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SettingsHeader
          title="Rules"
          subtitle={useRulesLine()}
          search={{ label: "Find a rule", words, onSearch: search, testID: "rules-search" }}
        />
      }
    >
      <RulesGate>
        {(entries) => <Rules entries={entries} words={words} kind={kind} onKind={setKind} />}
      </RulesGate>
    </Screen>
  );
}
