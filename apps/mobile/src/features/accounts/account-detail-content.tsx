import type { AccountContactView, AccountDetailView } from "@ampm/core";
import { Columns, InternalPanel, Stack, Text } from "@ampm/ui";

import { AccountAccess } from "./account-access";
import { AccountAgreements } from "./account-agreements";
import { AccountContacts } from "./account-contacts";
import { AccountEnquiries } from "./account-enquiries";
import { AccountFacts } from "./account-facts";
import { AccountPayments } from "./account-payments";
import { AccountSavedHotels } from "./account-saved-hotels";
import { AccountSubscriptions } from "./account-subscriptions";
import type { AccountPermissions } from "./use-account-permissions";
import { useCanPauseAccount } from "./use-can-pause-account";

/** What the page's panels open; each is undefined for a reader who may not do it. */
export interface AccountActions {
  readonly onRecordPayment: ((subscriptionId: string) => void) | undefined;
  readonly onEditContact: ((contact: AccountContactView) => void) | undefined;
  readonly onAddContact: (() => void) | undefined;
}

export interface AccountDetailContentProps {
  readonly accountId: string;
  readonly account: AccountDetailView;
  readonly permissions: AccountPermissions;
  readonly actions: AccountActions;
}

/**
 * A loaded client account (Admin-Account), in two columns from 1024: what they have with us (the month of
 * hotel discovery, enquiries, saved hotels, agreements) beside who they are (the people who sign in and
 * whether they can, the couple, what only Finance and only the team see). One column below that, in the same order.
 *
 *   <AccountDetailContent accountId={id} account={data} permissions={permissions} actions={actions} />
 */
export function AccountDetailContent({
  accountId,
  account,
  permissions,
  actions,
}: AccountDetailContentProps) {
  const canPause = useCanPauseAccount();
  return (
    <Columns ratios={[2, 1]} gap={4.5} align="start" testID="account-columns">
      <Stack key="main" gap={4.5}>
        <AccountSubscriptions accountId={accountId} onRecordPayment={actions.onRecordPayment} />
        <AccountEnquiries
          accountId={accountId}
          canRead={permissions.canReadEnquiries}
          canCreate={permissions.canCreateEnquiry}
          contacts={account.contacts}
        />
        <AccountSavedHotels accountId={accountId} canRead={permissions.canReadSavedHotels} />
        <AccountAgreements
          accountId={accountId}
          canRead={permissions.canReadAgreements}
          canCreate={permissions.canCreateAgreement}
          hotelOnly={permissions.agreementsHotelOnly}
        />
      </Stack>
      <Stack key="side" gap={4.5}>
        <AccountContacts
          contacts={account.contacts}
          onEdit={actions.onEditContact}
          onAdd={actions.onAddContact}
        />
        <AccountAccess account={account} canPause={canPause} />
        <AccountFacts account={account} canOpenLead={permissions.canReadLeads} />
        <AccountPayments accountId={accountId} />
        {account.internalNotes ? (
          <InternalPanel testID="account-notes">
            <Text>{account.internalNotes}</Text>
          </InternalPanel>
        ) : null}
      </Stack>
    </Columns>
  );
}
