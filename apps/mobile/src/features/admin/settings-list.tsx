import { View } from "react-native";

import { useConfigurations } from "@ampm/api-client";
import { capitalised, countWord } from "@ampm/core";
import { Badge, Card, Grid, Icon, ListItem, Row, Stack, Text, useLayoutAt } from "@ampm/ui";

import { ListPart } from "@/components/list-part";
import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { ADMIN_SECTIONS } from "./admin-sections";
import { ApartFrame } from "./apart-frame";
import { toConfigEntries } from "./configuration.format";
import { ruleGroups } from "./rules";
import { isUnset, unsetRules } from "./rules.find";
import { settingsPageIcon } from "./settings-icons";
import type { SettingsGroup, SettingsPage } from "./settings-groups";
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

interface PageProps {
  readonly page: SettingsPage;
  /** How many things on it wait for the reader. */
  readonly waiting: number;
}

/** What the page is for, or what it waits for: "One has no value yet". */
function lineOf({ page, waiting }: PageProps): string {
  if (waiting === 0) return page.subtitle;
  return `${capitalised(countWord(waiting))} ${waiting === 1 ? "has" : "have"} no value yet`;
}

function labelOf(props: PageProps): string {
  const line = lineOf(props);
  return `${props.page.label}: ${line.charAt(0).toLowerCase()}${line.slice(1)}`;
}

function PageIcon({ page }: Pick<PageProps, "page">) {
  return (
    <View className="h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface">
      <Icon name={settingsPageIcon(page.key)} size="md" />
    </View>
  );
}

function PageRow({ isFirst, ...props }: PageProps & { readonly isFirst: boolean }) {
  const link = usePageLink();
  const { page, waiting } = props;
  return (
    <ListItem
      tone="plain"
      leading={<PageIcon page={page} />}
      title={page.label}
      subtitle={lineOf(props)}
      trailing={waiting > 0 ? <Badge count={waiting} size="md" /> : undefined}
      showChevron={waiting === 0}
      {...link(page.href)}
      accessibilityLabel={labelOf(props)}
      className={isFirst ? "border-t-0" : undefined}
      testID={`admin-section-${page.key}`}
    />
  );
}

function PageCard(props: PageProps) {
  const link = usePageLink();
  const { page, waiting } = props;
  return (
    <Card
      padding="none"
      className="flex-1 flex-row items-center gap-3.5 rounded-xl p-4"
      {...link(page.href)}
      accessibilityLabel={labelOf(props)}
      testID={`admin-section-${page.key}`}
    >
      <PageIcon page={page} />
      <View className="min-w-0 flex-1 gap-0.5">
        <Row gap={2}>
          <Text weight="extrabold" className="text-lg">
            {page.label}
          </Text>
          <Badge count={waiting} size="md" />
        </Row>
        <Text tone="muted" className="text-md">
          {lineOf(props)}
        </Text>
      </View>
    </Card>
  );
}

export interface SettingsListProps {
  readonly groups: readonly SettingsGroup[];
}

/**
 * The settings pages in the menu's groups, in the team's new look: rows on a phone, small cards from 768, each with
 * its icon, and with what waits there for whoever can answer it.
 *
 *   <SettingsList groups={settingsGroups(me, isTablet)} />
 */
export function SettingsList({ groups }: SettingsListProps) {
  const isWide = useLayoutAt("md");
  const unset = useUnsetRules();
  const waitingOn = ({ href }: SettingsPage): number => (href === RULES ? unset : 0);
  return (
    <Stack gap={5}>
      {groups.map(({ label = "Settings", pages, isApart }) => (
        <ApartFrame key={label} isApart={isApart}>
          <ListPart title={label} testID={`admin-group-${label}`}>
            {isWide ? (
              <Grid columns={{ md: 2, lg: 3 }} gap={3}>
                {pages.map((page) => (
                  <PageCard key={page.key} page={page} waiting={waitingOn(page)} />
                ))}
              </Grid>
            ) : (
              <Card padding="none" className="px-4 py-1">
                <RowList>
                  {pages.map((page, index) => (
                    <PageRow
                      key={page.key}
                      page={page}
                      waiting={waitingOn(page)}
                      isFirst={index === 0}
                    />
                  ))}
                </RowList>
              </Card>
            )}
          </ListPart>
        </ApartFrame>
      ))}
    </Stack>
  );
}
