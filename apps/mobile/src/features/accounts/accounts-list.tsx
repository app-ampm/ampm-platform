import { coupleSubtitle, type AccountView } from "@ampm/core";
import type { PageLink } from "@ampm/ui";
import { View } from "react-native";

import { LongRowList } from "@/components/row-list";

import { accountDay, accountRowSummary, accountStanding } from "./accounts.format";
import { ClientPhoneRow } from "./client-phone-row";
import { StatusMark } from "@/components/status-mark";

export interface AccountsListProps {
  /** The loaded client accounts, newest first. */
  readonly accounts: readonly AccountView[];
  readonly linkTo: (accountId: string) => PageLink;
}

/**
 * The client accounts on a phone (AmClients): the name and the couple, unless the account is already named after them,
 * then the places they like, since when they are a client and how they stand. A row opens the client's page.
 */
export function AccountsList({ accounts, linkTo }: AccountsListProps) {
  return (
    <View testID="accounts-list">
      <LongRowList
        rows={accounts}
        keyExtractor={({ id }) => id}
        renderRow={(account) => (
          <ClientPhoneRow
            title={account.name}
            detail={coupleSubtitle(account)}
            facts={[
              { key: "where", label: "Where", value: account.preferredLocations ?? "Not given" },
              { key: "since", label: "Client since", value: accountDay(account.createdAt) },
              {
                key: "standing",
                label: "Standing",
                value: <StatusMark {...accountStanding(account.status)} />,
              },
            ]}
            link={linkTo(account.id)}
            label={accountRowSummary(account.name, account.status)}
            testID={`account-row-${account.id}`}
          />
        )}
      />
    </View>
  );
}
