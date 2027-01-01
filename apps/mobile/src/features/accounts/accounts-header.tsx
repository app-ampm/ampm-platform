import { use } from "react";

import { useMe } from "@ampm/api-client";
import type { ClientAccountStatus } from "@ampm/core";
import { Button, FilterChip, ScreenHeader, ScrollRow, Stack, useLayoutAt } from "@ampm/ui";

import { SearchField } from "@/components/search-field";
import { staffPlacesFor } from "@/navigation/staff-places";
import { TeamLookContext, useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { accountStatusLabel } from "./accounts.format";
import { useAccountPermissions } from "./use-account-permissions";

const STATUSES: readonly ClientAccountStatus[] = ["active", "prospect", "suspended", "closed"];
const SAVED_HOTELS = "/leads/saved-hotels";

export interface AccountsHeaderProps {
  /** The status the list is narrowed to; undefined for everyone. */
  readonly status: ClientAccountStatus | undefined;
  readonly onStatus: (status: ClientAccountStatus | undefined) => void;
  /** What is searched now. */
  readonly words: string;
  readonly onSearch: (words: string) => void;
}

/** The way to every client's saved hotels, for a role that may read them. */
function SavedHotelsButton() {
  const link = usePageLink();
  return (
    <Button
      variant="secondary"
      icon="heart"
      {...link(SAVED_HOTELS)}
      testID="accounts-saved-hotels-link"
    >
      Saved hotels
    </Button>
  );
}

/** Whether the person may read every client's saved hotels, and the menu they have does not lead there: Sales, for one. */
function useNeedsSavedHotels(): boolean {
  const { data: me } = useMe();
  const { canReadSavedHotels } = useAccountPermissions();
  const isNewMenu = use(TeamLookContext) !== null;
  if (!me || !canReadSavedHotels) return false;
  if (!isNewMenu) return true;
  return !staffPlacesFor(me).some(({ pages }) => pages.some(({ href }) => href === SAVED_HOTELS));
}

/** Whether the menu beside the page lists it: the new one does once it is there, the old one while it is open. */
function useIsInMenu(): boolean {
  const isNewMenu = use(TeamLookContext) !== null;
  const { isRailExpanded } = useWindowClass();
  return useIsListed(isNewMenu || isRailExpanded);
}

function StatusChips({ status, onStatus }: Pick<AccountsHeaderProps, "status" | "onStatus">) {
  const isWide = useLayoutAt("md");
  return (
    <ScrollRow bleeds={!isWide} accessibilityLabel="Which clients" testID="accounts-filters">
      <FilterChip
        label="Everyone"
        selected={status === undefined}
        onPress={() => onStatus(undefined)}
        testID="accounts-status-everyone"
      />
      {STATUSES.map((option) => (
        <FilterChip
          key={option}
          label={accountStatusLabel(option)}
          selected={status === option}
          onPress={() => onStatus(option)}
          testID={`accounts-status-${option}`}
        />
      ))}
    </ScrollRow>
  );
}

/**
 * The top of the clients' page (AClients): what the page is, every client's saved hotels for whoever has them nowhere
 * in the menu, the search over the page's whole width, and the status the list is narrowed to.
 *
 *   <AccountsHeader status={status} onStatus={setStatus} words={words} onSearch={setWords} />
 */
export function AccountsHeader({ status, onStatus, words, onSearch }: AccountsHeaderProps) {
  const back = useBackTo("/leads");
  const isInMenu = useIsInMenu();
  const needsSavedHotels = useNeedsSavedHotels();
  return (
    <Stack gap={6}>
      <ScreenHeader
        title="Clients"
        subtitle="People who can sign in. We make every account ourselves."
        onBack={isInMenu ? undefined : back}
        backLabel="Leads"
        actions={needsSavedHotels ? <SavedHotelsButton /> : undefined}
      />
      <Stack gap={3}>
        <SearchField
          label="Name, mobile or email"
          hint="Find a name, mobile or email"
          onSearch={onSearch}
          initialWords={words}
          testID="accounts-search"
        />
        <StatusChips status={status} onStatus={onStatus} />
      </Stack>
    </Stack>
  );
}
