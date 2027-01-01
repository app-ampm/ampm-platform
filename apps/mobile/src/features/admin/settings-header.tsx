import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { ScrollRow, Stack, useLayoutAt, type IconName } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { TeamListHeader, type ListSearch } from "@/components/team-list-header";
import { useIsListed } from "@/navigation/team-look";
import { useWindowClass } from "@/navigation/use-window-class";

interface AddOf {
  /** What it adds: "Add a role". */
  readonly label: string;
  readonly onPress: () => void;
  readonly testID: string;
  readonly icon?: IconName | undefined;
}

export interface SettingsHeaderProps {
  readonly title: string;
  /** One line under the title: what the page is for. */
  readonly subtitle?: string | undefined;
  readonly search?: ListSearch | undefined;
  /** The page's one gold button, for whoever may add. */
  readonly add?: AddOf | undefined;
  /** The page's other buttons, beside the gold one. */
  readonly actions?: ReactNode;
  /** What narrows the list, as pills in one row under the title. */
  readonly picks?: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * The top of every settings page: its name, one line and the gold button, then one row for the search and what narrows
 * the list. The open menu lists the settings pages itself; where it is folded to icons, and on a phone, the way back
 * leads to the list of them (`/admin`).
 *
 *   <SettingsHeader title="Rules" subtitle="The limits AMPM works by." />
 */
export function SettingsHeader({ search, add, picks, ...rest }: SettingsHeaderProps) {
  const router = useRouter();
  const isWide = useLayoutAt("md");
  const isListed = useIsListed(useWindowClass().isRailExpanded);
  const { title, subtitle, actions, testID } = rest;
  return (
    <Stack gap={4} testID={testID}>
      <TeamListHeader
        title={title}
        subtitle={subtitle}
        onBack={isListed ? undefined : () => router.dismissTo("/admin")}
        backLabel="Settings"
        search={search}
        add={add ? { ...add, press: { onPress: add.onPress } } : undefined}
        actions={actions}
      />
      {isWide && (search || picks) ? <ListTools search={search}>{picks}</ListTools> : null}
      {!isWide && picks ? (
        <ScrollRow bleeds accessibilityLabel="What to show">
          {picks}
        </ScrollRow>
      ) : null}
    </Stack>
  );
}
