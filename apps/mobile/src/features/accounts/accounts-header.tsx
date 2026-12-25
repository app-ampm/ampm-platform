import { useMe } from "@ampm/api-client";
import type { ClientAccountStatus } from "@ampm/core";
import { Button, FilterChip, Row, ScreenHeader, Select, Stack, useLayoutAt } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { SearchField } from "@/components/search-field";
import { TeamListHeader } from "@/components/team-list-header";
import { staffPlacesFor } from "@/navigation/staff-places";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { useIsNewLook } from "@/navigation/use-is-new-look";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { accountStatusLabel } from "./accounts.format";
import { useAccountPermissions } from "./use-account-permissions";

const STATUSES: readonly ClientAccountStatus[] = ["active", "prospect", "suspended", "closed"];
const SEARCH_LABEL = "Name, mobile or email";
const SAVED_HOTELS = "/leads/saved-hotels";
const TITLE = "Client accounts";
const SUBTITLE = "People who can sign in. We make every account ourselves.";

export interface AccountsHeaderProps {
  /** The status the list is narrowed to; undefined for everyone. */
  readonly status: ClientAccountStatus | undefined;
  readonly onStatus: (status: ClientAccountStatus | undefined) => void;
  /** What is searched now. */
  readonly words: string;
  readonly onSearch: (words: string) => void;
}

/** The way to every client's saved hotels, for a role that may read them. */
function SavedHotelsButton({ isRound = false }: { readonly isRound?: boolean }) {
  const link = usePageLink();
  return (
    <Button
      variant="night"
      size={isRound ? "sm" : "md"}
      icon="heart"
      accessibilityLabel="Saved hotels"
      {...link(SAVED_HOTELS)}
      testID="accounts-saved-hotels-link"
    >
      {isRound ? undefined : "Saved hotels"}
    </Button>
  );
}

/** Whether the person may read every client's saved hotels and has them nowhere in the menu: Sales, for one. */
function useNeedsSavedHotels(): boolean {
  const { data: me } = useMe();
  const { canReadSavedHotels } = useAccountPermissions();
  if (!me || !canReadSavedHotels) return false;
  return !staffPlacesFor(me).some(({ pages }) => pages.some(({ href }) => href === SAVED_HOTELS));
}

function StatusChips({ status, onStatus }: Pick<AccountsHeaderProps, "status" | "onStatus">) {
  return (
    <Row gap={2} wrap testID="accounts-filters">
      <FilterChip
        label="Everyone"
        selected={status === undefined}
        onPress={() => onStatus(undefined)}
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
    </Row>
  );
}

const EVERYONE = "everyone";

/** At a desk the search and the status stand in one row under the title; a phone has the search behind a button. */
function NewLookHeader({ status, onStatus, words, onSearch }: AccountsHeaderProps) {
  const isWide = useLayoutAt("md");
  const back = useBackTo("/leads");
  const isListed = useIsListed(true);
  const needsSavedHotels = useNeedsSavedHotels();
  const search = { label: SEARCH_LABEL, words, onSearch, testID: "accounts-search" };
  return (
    <Stack gap={4.5}>
      <TeamListHeader
        title={TITLE}
        subtitle={SUBTITLE}
        onBack={isListed ? undefined : back}
        search={search}
        actions={needsSavedHotels ? <SavedHotelsButton isRound={!isWide} /> : undefined}
      />
      <ListTools search={isWide ? search : undefined}>
        <Select<ClientAccountStatus | typeof EVERYONE>
          look="pill"
          label="Status"
          value={status ?? EVERYONE}
          isOn={status !== undefined}
          options={[
            { value: EVERYONE, label: "Everyone" },
            ...STATUSES.map((value) => ({ value, label: accountStatusLabel(value) })),
          ]}
          onChange={(next) => onStatus(next === EVERYONE ? undefined : next)}
          testID="accounts-status"
        />
      </ListTools>
    </Stack>
  );
}

/**
 * The header before the team's new look: the search, every client's saved hotels for a role that may read them, and
 * chips that narrow the list to a status.
 */
function OldHeader({ status, onStatus, onSearch }: AccountsHeaderProps) {
  const back = useBackTo("/leads");
  const { isWide, isRailExpanded } = useWindowClass();
  const isListed = useIsListed(isRailExpanded);
  const { canReadSavedHotels } = useAccountPermissions();
  const search = (className: string) => (
    <SearchField
      label={SEARCH_LABEL}
      onSearch={onSearch}
      className={className}
      testID="accounts-search"
    />
  );
  const savedHotels = canReadSavedHotels ? <SavedHotelsButton /> : null;
  return (
    <Stack gap={4.5}>
      <ScreenHeader
        title={TITLE}
        subtitle={SUBTITLE}
        // The open menu lists the accounts; without it the way back is to the leads.
        onBack={isListed ? undefined : back}
        actions={
          isWide ? (
            <>
              {search("w-56 xl:w-80")}
              {savedHotels}
            </>
          ) : undefined
        }
      />
      {isWide ? null : (
        <Stack gap={2.5}>
          {search("w-full")}
          {savedHotels}
        </Stack>
      )}
      <StatusChips status={status} onStatus={onStatus} />
    </Stack>
  );
}

/** Until it is known which look the person has: what the two have in common. */
function WaitingHeader() {
  const back = useBackTo("/leads");
  const isListed = useIsListed(useWindowClass().isRailExpanded);
  return <ScreenHeader title={TITLE} subtitle={SUBTITLE} onBack={isListed ? undefined : back} />;
}

/**
 * The client accounts' header (Admin-Accounts): what the page is, the search and the status the list is narrowed to.
 *
 *   <AccountsHeader status={status} onStatus={setStatus} words={words} onSearch={setWords} />
 */
export function AccountsHeader(props: AccountsHeaderProps) {
  const isNewLook = useIsNewLook();
  if (isNewLook === null) return <WaitingHeader />;
  return isNewLook ? <NewLookHeader {...props} /> : <OldHeader {...props} />;
}
