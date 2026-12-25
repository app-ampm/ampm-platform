import { use, type ReactNode } from "react";
import { useRouter } from "expo-router";

import { Button, ScreenHeader, ScrollRow, Stack, useLayoutAt, type IconName } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { SearchField } from "@/components/search-field";
import { TeamListHeader, type ListSearch } from "@/components/team-list-header";
import { TeamLookContext, useIsListed } from "@/navigation/team-look";
import { useWindowClass } from "@/navigation/use-window-class";

interface AddOf {
  /** What it adds: "Add a role". */
  readonly label: string;
  readonly onPress: () => void;
  readonly testID: string;
  /** Default a plus. */
  readonly icon?: IconName | undefined;
}

export interface SettingsHeaderProps {
  readonly title: string;
  /** What the team's new look calls the page, where that differs: its name in the menu. */
  readonly newTitle?: string | undefined;
  /** One line under the title: what the page is for. */
  readonly subtitle?: string | undefined;
  readonly search?: ListSearch | undefined;
  /** The page's one gold button, for whoever may add. */
  readonly add?: AddOf | undefined;
  /** The page's other buttons, beside the gold one. */
  readonly actions?: ReactNode;
  /** What narrows the list, as pills in one row under the title: the team's new look only. */
  readonly picks?: ReactNode;
  readonly testID?: string | undefined;
}

type HeaderProps = SettingsHeaderProps & { readonly onBack: (() => void) | undefined };

/** The team's new look: one row under the title for the search and what narrows the list. */
function NewHeader({ search, add, picks, ...rest }: HeaderProps) {
  const isWide = useLayoutAt("md");
  const { title, newTitle = title, subtitle, onBack, actions } = rest;
  return (
    <Stack gap={4} testID={rest.testID}>
      <TeamListHeader
        title={newTitle}
        subtitle={subtitle}
        onBack={onBack}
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

function OldHeader({ search, add, actions, ...rest }: HeaderProps) {
  const { title, subtitle, onBack, testID } = rest;
  const hasActions = Boolean(search ?? add ?? actions);
  return (
    <ScreenHeader
      title={title}
      subtitle={subtitle}
      onBack={onBack}
      backLabel="All settings"
      actions={
        hasActions ? (
          <>
            {search ? (
              <SearchField
                label={search.label}
                onSearch={search.onSearch}
                className="w-full md:w-56 xl:w-80"
                testID={search.testID}
              />
            ) : null}
            {actions}
            {add ? (
              <Button icon={add.icon ?? "plus"} onPress={add.onPress} testID={add.testID}>
                {add.label}
              </Button>
            ) : null}
          </>
        ) : undefined
      }
      testID={testID}
    />
  );
}

/**
 * The top of every settings page. The open menu lists the settings pages itself; where it is folded to
 * icons, and on a phone, the round button goes back to the list of them (`/admin`).
 *
 *   <SettingsHeader title="Rules" subtitle="The limits AMPM works by." />
 */
export function SettingsHeader(props: SettingsHeaderProps) {
  const router = useRouter();
  const isNewLook = use(TeamLookContext) !== null;
  const isListed = useIsListed(useWindowClass().isRailExpanded);
  const onBack = isListed ? undefined : () => router.dismissTo("/admin");
  return isNewLook ? (
    <NewHeader {...props} onBack={onBack} />
  ) : (
    <OldHeader {...props} onBack={onBack} />
  );
}
