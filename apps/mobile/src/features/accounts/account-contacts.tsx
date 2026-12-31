import type { AccountContactView } from "@ampm/core";
import { Button, ListItem, Section, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { relationLabel } from "./accounts.format";
import { StatusMark } from "@/components/status-mark";

/** "Bride, decides": who they are to the wedding, and whether they decide. */
function roleLine({ relation, isDecisionMaker }: AccountContactView): string {
  return isDecisionMaker ? `${relationLabel(relation)}, decides` : relationLabel(relation);
}

const signInLabel = ({ userId }: AccountContactView): string =>
  userId === null ? "No sign-in yet" : "Own sign-in";

const reachLine = ({ phone, email }: AccountContactView): string | undefined =>
  [phone, email].filter((part): part is string => Boolean(part)).join(", ") || undefined;

/** One of them: who they are, how to reach them and whether they have a sign-in. Opens them for whoever may edit. */
function ContactRow({
  contact,
  onEdit,
}: {
  readonly contact: AccountContactView;
  readonly onEdit: ((contact: AccountContactView) => void) | undefined;
}) {
  const role = roleLine(contact);
  const signIn = signInLabel(contact);
  return (
    <ListItem
      tone="plain"
      title={contact.name}
      subtitle={role}
      meta={reachLine(contact)}
      trailing={<StatusMark label={signIn} tone={contact.userId === null ? "neutral" : "info"} />}
      showChevron={onEdit !== undefined}
      onPress={onEdit ? () => onEdit(contact) : undefined}
      accessibilityLabel={
        onEdit ? `Edit ${contact.name}, ${role}, ${signIn.toLowerCase()}` : undefined
      }
      testID={`contact-${contact.id}`}
    />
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
 * The people on a client account (AClient's "Who can sign in"): who each is to the wedding, how to reach them and
 * whether they have a sign-in of their own. A role that may edit opens one to change, invite or remove them; one that
 * may add gets the way to it beside the heading.
 *
 *   <AccountContacts contacts={account.contacts} onEdit={openContact} onAdd={addContact} />
 */
export function AccountContacts({ contacts, onEdit, onAdd }: AccountContactsProps) {
  return (
    <Section
      title="Who can sign in"
      trailing={
        onAdd ? (
          <Button variant="link" size="sm" onPress={onAdd} testID="contact-add">
            Add someone
          </Button>
        ) : undefined
      }
      testID="account-contacts"
    >
      {contacts.length === 0 ? (
        <Text tone="muted">Nobody yet.</Text>
      ) : (
        <RowList>
          {contacts.map((contact) => (
            <ContactRow key={contact.id} contact={contact} onEdit={onEdit} />
          ))}
        </RowList>
      )}
    </Section>
  );
}
