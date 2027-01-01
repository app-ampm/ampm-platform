import { coupleSubtitle, type AccountView } from "@ampm/core";
import { DataTable, Text, useLayoutAt, type DataTableColumn, type PageLink } from "@ampm/ui";
import { View } from "react-native";

import { TablePanel } from "@/components/table-panel";

import { accountDay, accountRowSummary, accountStanding } from "./accounts.format";
import { StatusMark } from "@/components/status-mark";

/** The client's name, and the couple under it unless the account is named after them. */
function ClientCell({ account }: { readonly account: AccountView }) {
  const couple = coupleSubtitle(account);
  return (
    <View>
      <Text weight="semibold" className="text-md">
        {account.name}
      </Text>
      {couple ? <Text className="text-sm">{couple}</Text> : null}
    </View>
  );
}

// The widths add up to 600, inside the page at 768 beside the folded menu, so a tablet shows the whole
// table without scrolling it sideways; the Client column takes the spare width.
const COLUMNS: DataTableColumn<AccountView>[] = [
  {
    key: "client",
    header: "Client",
    width: 180,
    grow: true,
    render: (account) => <ClientCell account={account} />,
  },
  {
    key: "locations",
    header: "Where",
    width: 140,
    render: (account) => (
      <Text numberOfLines={2} className="text-md">
        {account.preferredLocations ?? "Not given"}
      </Text>
    ),
  },
  {
    key: "added",
    header: "Client since",
    width: 165,
    render: (account) => (
      <Text className="text-md tabular-nums">{accountDay(account.createdAt)}</Text>
    ),
  },
  {
    key: "status",
    header: "Standing",
    width: 115,
    render: (account) => <StatusMark {...accountStanding(account.status)} />,
  },
];

/** From 1280 the columns stand further apart (AClients), so the names are not alone at the far left. */
const ROOMY: Readonly<Record<string, number>> = { locations: 260, added: 210, status: 150 };
const ROOMY_COLUMNS = COLUMNS.map((column) => ({
  ...column,
  width: ROOMY[column.key] ?? column.width,
}));

export interface AccountsTableProps {
  /** The loaded client accounts, newest first. */
  readonly accounts: readonly AccountView[];
  readonly linkTo: (accountId: string) => PageLink;
}

/**
 * The client accounts as a table on the page, from 768 (AClients): the client and the couple, the places they like,
 * since when they are a client and how they stand. A row opens the client's page.
 */
export function AccountsTable({ accounts, linkTo }: AccountsTableProps) {
  const isRoomy = useLayoutAt("xl");
  return (
    <TablePanel testID="accounts-table">
      <DataTable
        columns={isRoomy ? ROOMY_COLUMNS : COLUMNS}
        rows={accounts}
        keyExtractor={(account) => account.id}
        rowLink={(account) => linkTo(account.id)}
        rowAccessibilityLabel={(account) => accountRowSummary(account.name, account.status)}
      />
    </TablePanel>
  );
}
