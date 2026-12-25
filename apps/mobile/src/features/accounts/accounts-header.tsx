import type { ClientAccountStatus } from "@ampm/core";
import { Button, FilterChip, Row, ScreenHeader, Stack } from "@ampm/ui";

import { SearchField } from "@/components/search-field";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { accountStatusLabel } from "./accounts.format";
import { useAccountPermissions } from "./use-account-permissions";

const STATUSES: readonly ClientAccountStatus[] = ["active", "prospect", "suspended", "closed"];
const SEARCH_LABEL = "Name, mobile or email";

export interface AccountsHeaderProps {
  /** The status the list is narrowed to; undefined for everyone. */
  readonly status: ClientAccountStatus | undefined;
  readonly onStatus: (status: ClientAccountStatus | undefined) => void;
  readonly onSearch: (words: string) => void;
}

/** The way to every client's saved hotels, for a role that may read them. */
function SavedHotelsButton() {
  const link = usePageLink();
  return (
    <Button
      variant="night"
      icon="heart"
      {...link("/leads/saved-hotels")}
      testID="accounts-saved-hotels-link"
    >
      Saved hotels
    </Button>
  );
}

function StatusChips({ status, onStatus }: Omit<AccountsHeaderProps, "onSearch">) {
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

/**
 * The client accounts' header (Admin-Accounts): what the page is, the search, every client's saved hotels
 * for a role that may read them, and chips that narrow the list to a status.
 *
 *   <AccountsHeader status={status} onStatus={setStatus} onSearch={setWords} />
 */
export function AccountsHeader({ status, onStatus, onSearch }: AccountsHeaderProps) {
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
        title="Client accounts"
        subtitle="People who can sign in. We make every account ourselves."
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
