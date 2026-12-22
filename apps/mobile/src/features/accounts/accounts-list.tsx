import { coupleSubtitle, type AccountView } from "@ampm/core";
import { Avatar, Card, ListItem, StatusChip, type PageLink } from "@ampm/ui";

import {
  accountCreatedLabel,
  accountRowSummary,
  accountStatusLabel,
  accountStatusTone,
} from "./accounts.format";

export interface AccountsListProps {
  /** The loaded client accounts, newest first. */
  readonly accounts: readonly AccountView[];
  readonly linkTo: (accountId: string) => PageLink;
}

/**
 * The client accounts on a phone, as rows on one paper card: the client, the couple (unless the account
 * is already named after them) or when it was added, and the status. A row opens the client's page.
 */
export function AccountsList({ accounts, linkTo }: AccountsListProps) {
  return (
    <Card tone="paper" padding="none" className="px-4.5 py-2" testID="accounts-list">
      {accounts.map((account, index) => (
        <ListItem
          key={account.id}
          tone="plain"
          leading={<Avatar name={account.name} tone="highlight" />}
          title={account.name}
          subtitle={coupleSubtitle(account) ?? accountCreatedLabel(account.createdAt)}
          trailing={
            <StatusChip
              label={accountStatusLabel(account.status)}
              tone={accountStatusTone(account.status)}
              size="sm"
            />
          }
          {...linkTo(account.id)}
          accessibilityLabel={accountRowSummary(account.name, account.status)}
          className={index === 0 ? "border-t-0" : undefined}
          testID={`account-row-${account.id}`}
        />
      ))}
    </Card>
  );
}
