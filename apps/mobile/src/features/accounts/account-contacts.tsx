import type { AccountContactView } from "@ampm/core";
import { Avatar, Button, ListItem, Text } from "@ampm/ui";
import { View } from "react-native";

import { Panel } from "@/components/panel";

import { relationLabel } from "./accounts.format";

/** "Bride, own sign-in, decides": who they are to the wedding, then what they may do. */
function roleLine(contact: AccountContactView): string {
  return [
    relationLabel(contact.relation),
    contact.userId === null ? "no sign-in yet" : "own sign-in",
    contact.isDecisionMaker ? "decides" : null,
  ]
    .filter((part): part is string => part !== null)
    .join(", ");
}

const reachLine = ({ phone, email }: AccountContactView): string | undefined =>
  [phone, email].filter((part): part is string => Boolean(part)).join(", ") || undefined;

/** The contacts as rows; a row opens the contact when the reader may edit it. */
function ContactList({
  contacts,
  onEdit,
}: {
  readonly contacts: readonly AccountContactView[];
  readonly onEdit: ((contact: AccountContactView) => void) | undefined;
}) {
  return (
    <View>
      {contacts.map((contact, index) => (
        <ListItem
          key={contact.id}
          tone="plain"
          leading={<Avatar name={contact.name} tone="highlight" />}
          title={contact.name}
          subtitle={roleLine(contact)}
          meta={reachLine(contact)}
          onPress={onEdit ? () => onEdit(contact) : undefined}
          accessibilityLabel={onEdit ? `Edit ${contact.name}, ${roleLine(contact)}` : undefined}
          className={index === 0 ? "border-t-0" : undefined}
          testID={`contact-${contact.id}`}
        />
      ))}
    </View>
  );
}

export interface AccountContactsProps {
  readonly contacts: readonly AccountContactView[];
  /** Opens a contact to edit; undefined for a reader who may not edit (the rows are read-only). */
  readonly onEdit: ((contact: AccountContactView) => void) | undefined;
  /** Opens the add-contact sheet; undefined for a reader who may not add. */
  readonly onAdd: (() => void) | undefined;
}

/**
 * The people on a client account (Admin-Account's "Who can sign in"): who each is to the wedding, whether
 * they have a sign-in of their own, and how to reach them. A role that may edit opens one to change,
 * invite or remove them; one that may add gets the button under the list.
 *
 *   <AccountContacts contacts={account.contacts} onEdit={openContact} onAdd={addContact} />
 */
export function AccountContacts({ contacts, onEdit, onAdd }: AccountContactsProps) {
  return (
    <Panel title="Who can sign in" testID="account-contacts">
      {contacts.length === 0 ? (
        <Text tone="muted">Nobody yet.</Text>
      ) : (
        <ContactList contacts={contacts} onEdit={onEdit} />
      )}
      {onAdd ? (
        <Button
          variant="secondary"
          size="sm"
          icon="plus"
          onPress={onAdd}
          className="self-start"
          testID="contact-add"
        >
          Add a family member
        </Button>
      ) : null}
    </Panel>
  );
}
