import {
  coupleSubtitle,
  type AccountContactView,
  type HotelEnquiryStaffDetailView,
} from "@ampm/core";
import { Avatar, Button, Row, Stack, Text } from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";
import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { relationLabel } from "../accounts/accounts.format";
import { useEnquiryClient, type EnquiryClient } from "./use-enquiry-client";

type Enquiry = Pick<
  HotelEnquiryStaffDetailView,
  "accountId" | "accountName" | "requestedByUserId" | "contactPreference"
>;

/** How to reach the person who asked, and how they like to be reached. */
function reachRows(contact: AccountContactView | undefined, preference: string | null): FactRow[] {
  const known = contact
    ? [
        {
          key: "contact",
          label: "Who asked",
          value: contact.name,
          detail: relationLabel(contact.relation),
        },
        { key: "phone", label: "Phone", value: contact.phone },
        { key: "email", label: "Email", value: contact.email },
      ]
    : [];
  const prefers = preference ? [{ key: "prefers", label: "Prefers", value: preference }] : [];
  return [...known, ...prefers];
}

/** The account's name beside its initials, and the couple's names when they are not the name itself. */
function ClientIdentity({ name, account }: Pick<EnquiryClient, "name" | "account">) {
  const coupleNames = coupleSubtitle({ name, coupleNames: account.data?.coupleNames ?? null });
  return (
    <Row gap={3.5} align="center">
      <Avatar name={name} size="lg" tone="highlight" />
      <Stack gap={0} className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" className="text-base">
          {name}
        </Text>
        {coupleNames ? <Text tone="muted">{coupleNames}</Text> : null}
      </Stack>
    </Row>
  );
}

/**
 * Who sent the enquiry: the client account and, from its contacts, the person who asked, with their phone
 * and email, buttons to reach them and the way into the account. A role the CRM refuses still sees the
 * account's name, which the enquiry carries itself.
 */
export function EnquiryClientPanel({ enquiry }: { readonly enquiry: Enquiry }) {
  const link = usePageLink();
  const { account, contact, name } = useEnquiryClient(enquiry);
  const rows = reachRows(contact, enquiry.contactPreference);
  return (
    <Panel title="The client" testID="enquiry-client-card">
      <ClientIdentity name={name} account={account} />
      {rows.length > 0 ? <FactRows items={rows} /> : null}
      <Row gap={2} wrap>
        {contact ? (
          <ContactButtons
            name={contact.name}
            phone={contact.phone}
            email={contact.email}
            size="sm"
            testID="enquiry-contact"
          />
        ) : null}
        {account.isSuccess ? (
          <Button
            variant="secondary"
            size="sm"
            iconEnd="arrow-right"
            {...link({
              pathname: "/leads/accounts/[accountId]",
              params: { accountId: enquiry.accountId },
            })}
          >
            Open client account
          </Button>
        ) : null}
      </Row>
    </Panel>
  );
}
