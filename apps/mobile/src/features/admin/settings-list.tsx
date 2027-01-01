import { View } from "react-native";

import { useConfigurations } from "@ampm/api-client";
import { capitalised, countWord } from "@ampm/core";
import { Icon, ListItem, Section } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { usePageLink } from "@/navigation/use-page-link";

import { ADMIN_SECTIONS } from "./admin-sections";
import { toConfigEntries } from "./configuration.format";
import { ruleGroups } from "./rules";
import { isUnset, unsetRules } from "./rules.find";
import type { SettingsGroup, SettingsPage } from "./settings-groups";
import { settingsPageIcon } from "./settings-icons";
import { useCanChangeRule } from "./use-can-change-rule";

const RULES = ADMIN_SECTIONS.find(({ key }) => key === "configuration")?.href;

/** How many rules still need a value from the reader; none while they are not known. */
function useUnsetRules(): number {
  const { data } = useConfigurations();
  const canChange = useCanChangeRule();
  if (!data) return 0;
  const groups = ruleGroups(toConfigEntries(data));
  const unset = unsetRules(groups, (line) => canChange(line.settingKey) && isUnset(line));
  return unset?.lines.length ?? 0;
}

interface PageRowProps {
  readonly page: SettingsPage;
  /** How many things on it wait for the reader. */
  readonly waiting: number;
}

/** What it waits for: "One has no value yet". */
const waitingWords = (waiting: number): string =>
  `${capitalised(countWord(waiting))} ${waiting === 1 ? "has" : "have"} no value yet`;

function labelOf({ page, waiting }: PageRowProps): string {
  const line = waiting === 0 ? page.subtitle : waitingWords(waiting);
  return `${page.label}: ${line.charAt(0).toLowerCase()}${line.slice(1)}`;
}

/** One page: its drawing, its name and what it is for, and what waits there. */
function PageRow(props: PageRowProps) {
  const link = usePageLink();
  const { page, waiting } = props;
  return (
    <ListItem
      tone="plain"
      leading={<Icon name={settingsPageIcon(page.key)} tone="accent" />}
      title={page.label}
      subtitle={page.subtitle}
      footer={waiting > 0 ? <StatusMark label={waitingWords(waiting)} tone="danger" /> : undefined}
      showChevron
      {...link(page.href)}
      accessibilityLabel={labelOf(props)}
      testID={`admin-section-${page.key}`}
    />
  );
}

export interface SettingsListProps {
  readonly groups: readonly SettingsGroup[];
}

/**
 * The settings pages in the menu's groups, each a row with its drawing and what waits there for whoever can answer it.
 * The developer's stands further off, so that nobody opens it by mistake.
 *
 *   <SettingsList groups={settingsGroups(me, isTablet)} />
 */
export function SettingsList({ groups }: SettingsListProps) {
  const unset = useUnsetRules();
  const waitingOn = ({ href }: SettingsPage): number => (href === RULES ? unset : 0);
  return groups.map(({ label = "Pages", pages, isApart }) => (
    <View
      key={label}
      className={isApart ? "pt-9 lg:pt-12" : undefined}
      testID={isApart ? "admin-apart" : undefined}
    >
      <Section title={label} testID={`admin-group-${label}`}>
        <RowList>
          {pages.map((page) => (
            <PageRow key={page.key} page={page} waiting={waitingOn(page)} />
          ))}
        </RowList>
      </Section>
    </View>
  ));
}
