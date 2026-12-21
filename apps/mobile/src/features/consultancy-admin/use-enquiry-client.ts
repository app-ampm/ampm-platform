import { useAccount } from "@ampm/api-client";
import type { AccountContactView, HotelEnquiryStaffView } from "@ampm/core";

import { firstName } from "../sales/lead-signals";

type Enquiry = Pick<HotelEnquiryStaffView, "accountId" | "accountName" | "requestedByUserId">;

/** The person who sent the enquiry: their own contact row, else the account's decision maker. */
export function requesterContact(
  contacts: readonly AccountContactView[],
  requestedByUserId: string,
): AccountContactView | undefined {
  return (
    contacts.find((contact) => contact.userId === requestedByUserId) ??
    contacts.find((contact) => contact.isDecisionMaker) ??
    contacts[0]
  );
}

export interface EnquiryClient {
  /** The client account's own query: a role the CRM refuses still has the names below. */
  readonly account: ReturnType<typeof useAccount>;
  /** Who asked, from the account's contacts; undefined while they load and for a role without them. */
  readonly contact: AccountContactView | undefined;
  /** The account's name, which the enquiry carries itself. */
  readonly name: string;
  /** What to call them on a button: "Ananya", else the account's name, else "the client". */
  readonly callName: string;
}

/**
 * Who an enquiry is for. The contacts come from the staff account query, shared by every part of the page
 * that names the client; the account's name is on the enquiry, so nothing waits for it.
 *
 *   const { callName } = useEnquiryClient(enquiry); // `Send version 1 to ${callName}`
 */
export function useEnquiryClient(enquiry: Enquiry): EnquiryClient {
  const account = useAccount(enquiry.accountId);
  const contact = account.data
    ? requesterContact(account.data.contacts, enquiry.requestedByUserId)
    : undefined;
  const known = enquiry.accountName ?? account.data?.name;
  return {
    account,
    contact,
    name: known ?? "Client account",
    callName: contact ? firstName(contact.name) : (known ?? "the client"),
  };
}
