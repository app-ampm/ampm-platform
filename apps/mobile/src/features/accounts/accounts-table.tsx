import { coupleSubtitle, type AccountView } from "@ampm/core";
import {
  Avatar,
  Card,
  DataTable,
  Row,
  StatusChip,
  Text,
  type DataTableColumn,
  type PageLink,
} from "@ampm/ui";
import { View } from "react-native";

import {
  accountDay,
  accountRowSummary,
  accountStatusLabel,
  accountStatusTone,
} from "./accounts.format";

/** The client with their initials, and the couple under the name unless the account is named after them. */
function ClientCell({ account }: { readonly account: AccountView }) {
  const couple = coupleSubtitle(account);
  return (
    <Row gap={3}>
      <Avatar name={account.name} tone="highlight" />
      <View className="min-w-0 flex-1">
        <Text weight="extrabold" numberOfLines={1}>
          {account.name}
        </Text>
        {couple ? (
          <Text tone="muted" numberOfLines={1} className="text-md">
            {couple}
          </Text>
        ) : null}
      </View>
    </Row>
  );
}

// The widths add up to 600, inside the card at 768 beside the folded menu, so a tablet shows the whole
// table without scrolling it sideways; from 1024 the Client column takes the spare width.
const COLUMNS: DataTableColumn<AccountView>[] = [
  {
    key: "client",
    header: "Client",
    width: 220,
    grow: true,
    render: (account) => <ClientCell account={account} />,
  },
  {
    key: "status",
    header: "Status",
    width: 120,
    render: (account) => (
      <StatusChip
        label={accountStatusLabel(account.status)}
        tone={accountStatusTone(account.status)}
        size="sm"
      />
    ),
  },
  {
    key: "locations",
    header: "Where",
    width: 130,
    render: (account) => <Text numberOfLines={2}>{account.preferredLocations ?? "Not given"}</Text>,
  },
  {
    key: "added",
    header: "Client since",
    width: 130,
    render: (account) => <Text className="tabular-nums">{accountDay(account.createdAt)}</Text>,
  },
];

export interface AccountsTableProps {
  /** The loaded client accounts, newest first. */
  readonly accounts: readonly AccountView[];
  readonly linkTo: (accountId: string) => PageLink;
}

/**
 * The client accounts as a table on one paper card, from 768 (Admin-Accounts): the client and the couple,
 * the status, the places they like and since when they are a client. A row opens the client's page.
 */
export function AccountsTable({ accounts, linkTo }: AccountsTableProps) {
  return (
    <Card
      tone="paper"
      padding="none"
      className="px-4 pb-3 pt-4 md:rounded-3xl"
      testID="accounts-table"
    >
      <DataTable
        columns={COLUMNS}
        rows={accounts}
        keyExtractor={(account) => account.id}
        rowLink={(account) => linkTo(account.id)}
        rowAccessibilityLabel={(account) => accountRowSummary(account.name, account.status)}
      />
    </Card>
  );
}
