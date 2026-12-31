import type { AccountContactView, AccountDetailView } from "@ampm/core";

import { PageColumns } from "@/components/page-columns";

import { AccountAccess } from "./account-access";
import { AccountAgreements } from "./account-agreements";
import { AccountContacts } from "./account-contacts";
import { AccountEnquiries } from "./account-enquiries";
import { AccountFacts } from "./account-facts";
import { AccountNotes } from "./account-notes";
import { AccountPayments } from "./account-payments";
import { AccountSavedHotels } from "./account-saved-hotels";
import { AccountSubscriptions } from "./account-subscriptions";
import { AccountWeddings, StartWedding } from "./account-weddings";
import type { AccountPermissions } from "./use-account-permissions";
import { useCanPauseAccount } from "./use-can-pause-account";

/** What the page's panels open; each is undefined for a reader who may not do it. */
export interface AccountActions {
  readonly onRecordPayment: ((subscriptionId: string) => void) | undefined;
  readonly onEditContact: ((contact: AccountContactView) => void) | undefined;
  readonly onAddContact: (() => void) | undefined;
  readonly onEditDetails: (() => void) | undefined;
}

export interface AccountDetailContentProps {
  readonly accountId: string;
  readonly account: AccountDetailView;
  readonly permissions: AccountPermissions;
  readonly actions: AccountActions;
  /** One plan waits for a payment the reader may record: the header's gold button comes before all else. */
  readonly isPaymentFirst: boolean;
}

/** What they have with us: their plans, weddings, enquiries and agreements; then who signs in, and what they saved. */
function WithUs(props: AccountDetailContentProps) {
  const { accountId, account, permissions, actions, isPaymentFirst } = props;
  return (
    <>
      <AccountSubscriptions accountId={accountId} onRecordPayment={actions.onRecordPayment} />
      <AccountWeddings accountId={accountId} />
      <AccountEnquiries
        accountId={accountId}
        canRead={permissions.canReadEnquiries}
        canCreate={permissions.canCreateEnquiry}
        contacts={account.contacts}
      />
      <AccountAgreements
        accountId={accountId}
        canRead={permissions.canReadAgreements}
        canCreate={permissions.canCreateAgreement}
        hotelOnly={permissions.agreementsHotelOnly}
        isPaymentFirst={isPaymentFirst}
      />
      <AccountContacts
        contacts={account.contacts}
        onEdit={actions.onEditContact}
        onAdd={actions.onAddContact}
      />
      <AccountSavedHotels accountId={accountId} canRead={permissions.canReadSavedHotels} />
    </>
  );
}

/** Who they are, what only the team sees, their first wedding, and whether they can sign in at all. */
function AboutThem(props: AccountDetailContentProps) {
  const { accountId, account, permissions, actions, isPaymentFirst } = props;
  const canPause = useCanPauseAccount();
  return (
    <>
      <AccountFacts
        account={account}
        canOpenLead={permissions.canReadLeads}
        onEdit={actions.onEditDetails}
      />
      <AccountNotes notes={account.internalNotes} onEdit={actions.onEditDetails} />
      <StartWedding accountId={accountId} isQuiet={isPaymentFirst} />
      <AccountPayments accountId={accountId} />
      <AccountAccess account={account} canPause={canPause} />
    </>
  );
}

/**
 * A loaded client account (AClient), in two columns from 1024: what they have with us (their plans, weddings,
 * enquiries, agreements, who signs in, saved hotels) beside who they are (the couple, the team's notes, what only
 * Finance sees, whether they can sign in). One column below that, in the same order.
 *
 *   <AccountDetailContent accountId={id} account={data} permissions={permissions} actions={actions} isPaymentFirst={false} />
 */
export function AccountDetailContent(props: AccountDetailContentProps) {
  return (
    <PageColumns
      look="close"
      main={<WithUs {...props} />}
      side={<AboutThem {...props} />}
      testID="account-columns"
    />
  );
}
