import { useState, type ReactNode } from "react";

import { useAccounts, type CursorListResult } from "@ampm/api-client";
import type { AccountView, ClientAccountStatus } from "@ampm/core";
import {
  Card,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Screen,
  Skeleton,
  Stack,
  Text,
  useLayoutAt,
  type PageLink,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { AccountsHeader } from "./accounts-header";
import { AccountsList } from "./accounts-list";
import { AccountsTable } from "./accounts-table";

function AccountsLoading() {
  return (
    <Card tone="paper" padding="lg" testID="accounts-loading">
      <Stack gap={4}>
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </Stack>
    </Card>
  );
}

interface BodyProps {
  readonly accounts: CursorListResult<AccountView>;
  /** Whether a search or a status narrows the list, which the empty message says. */
  readonly isNarrowed: boolean;
  readonly linkTo: (accountId: string) => PageLink;
}

/** The loaded accounts and the next-page button. */
function AccountsLoaded({ accounts, linkTo }: BodyProps) {
  // A table from 768, phone rows below it. The loaded pages live in the query above the switch, so a
  // window crossing 768 shows the same accounts in the other form.
  const isTable = useLayoutAt("md");
  return (
    <Stack gap={4.5}>
      {isTable ? (
        <AccountsTable accounts={accounts.items} linkTo={linkTo} />
      ) : (
        <AccountsList accounts={accounts.items} linkTo={linkTo} />
      )}
      <LoadMore
        hasMore={accounts.hasMore}
        loading={accounts.isLoadingMore}
        failed={accounts.loadMoreError}
        onLoadMore={accounts.loadMore}
        testID="accounts-load-more"
      />
      <Text tone="muted">
        An account opens when you invite a lead. When a month ends, the client keeps reading what
        they saved.
      </Text>
    </Stack>
  );
}

function AccountsBody(props: BodyProps) {
  const { accounts, isNarrowed } = props;
  const goToSignIn = useGoToSignIn();
  if (accounts.isPending) return <AccountsLoading />;
  if (accounts.isError) {
    return (
      <QueryErrorState
        error={accounts.error}
        onRetry={accounts.refetch}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to view clients",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (accounts.items.length === 0) {
    return isNarrowed ? (
      <EmptyState
        title="Nobody matches"
        description="Change the search, or choose Everyone."
        testID="accounts-none-match"
      />
    ) : (
      <EmptyState
        title="No client accounts yet"
        description="An account opens when you invite a lead to subscribe."
      />
    );
  }
  return <AccountsLoaded {...props} />;
}

export interface AccountsListScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * The client accounts (Admin-Accounts), newest first: a search and the status chips over a table, or
 * rows on a phone, each opening the client's page. Staff with CRM access read it; the server refuses the
 * rest.
 *
 *   <AccountsListScreen tabBar={<AppTabBar />} />
 */
export function AccountsListScreen({ tabBar }: AccountsListScreenProps) {
  const link = usePageLink();
  const [status, setStatus] = useState<ClientAccountStatus | undefined>(undefined);
  const [words, setWords] = useState("");
  const accounts = useAccounts({ ...(status ? { status } : {}), ...(words ? { q: words } : {}) });
  const linkTo = (accountId: string): PageLink =>
    link({ pathname: "/leads/accounts/[accountId]", params: { accountId } });
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <AccountsHeader status={status} onStatus={setStatus} words={words} onSearch={setWords} />
      }
    >
      <AccountsBody
        accounts={accounts}
        isNarrowed={status !== undefined || words !== ""}
        linkTo={linkTo}
      />
    </Screen>
  );
}
