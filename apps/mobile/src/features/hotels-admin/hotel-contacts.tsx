import { View } from "react-native";

import { useDeleteContact } from "@ampm/api-client";
import type { HotelContactView } from "@ampm/core";
import { Button, Row, Stack, Text } from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";
import { StatusMark } from "@/components/status-mark";

import { ContactEditSheet } from "./contact-edit-sheet";
import { RowActions } from "./row-actions";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";
import { useManagedRows, type ManagedRows } from "./use-managed-rows";

interface ContactRowProps {
  readonly contact: HotelContactView;
  readonly rows: ManagedRows<HotelContactView>;
}

/** One person: their name and what they do, how to reach them, and Edit and Remove. */
function ContactRow({ contact, rows }: ContactRowProps) {
  const { id, name, roleTitle, phone, email } = contact;
  const can = useHotelRecordPermissions().contacts;
  const reach = [phone, email].filter(Boolean).join(", ");
  return (
    <Stack gap={2.5} className="border-t border-subtle py-3" testID={`contact-${id}`}>
      <Row gap={2} align="start" justify="between">
        <View className="min-w-0 flex-1 gap-0.5">
          <Row gap={2.5} align="center" wrap>
            <Text weight="semibold" tone="primary" className="text-md">
              {name}
            </Text>
            {contact.isPrimary ? <StatusMark label="Ask first" tone="info" /> : null}
          </Row>
          {roleTitle ? <Text className="text-sm">{roleTitle}</Text> : null}
          {reach ? (
            <Text tone="muted" className="text-sm" testID={`contact-${id}-summary`}>
              {reach}
            </Text>
          ) : null}
        </View>
        <RowActions
          editLabel={`Edit ${name}`}
          deleteLabel={`Remove ${name}`}
          onEdit={can.canUpdate ? () => rows.edit(contact) : undefined}
          onDelete={can.canDelete ? () => rows.remove(contact) : undefined}
          testID={`contact-${id}`}
        />
      </Row>
      {phone || email ? (
        <Row gap={2} wrap>
          <ContactButtons
            name={name}
            phone={phone}
            email={email}
            size="sm"
            testID={`contact-${id}`}
          />
        </Row>
      ) : null}
    </Stack>
  );
}

export interface HotelContactsProps {
  readonly hotelId: string;
  readonly contacts: readonly HotelContactView[];
}

/**
 * The people the team rings at the hotel (RESTRICTED-CONTACT), for the page's team-only panel: the first
 * to ask, each with Call and Email, and a way to add one for who may. Clients are never sent them, and staff only when
 * their grants read them (D-171), so the caller renders this only when the response carries contacts.
 *
 *   <InternalPanel><HotelContacts hotelId={id} contacts={hotel.contacts} /></InternalPanel>
 */
export function HotelContacts({ hotelId, contacts }: HotelContactsProps) {
  const remove = useDeleteContact(hotelId);
  const { canCreate } = useHotelRecordPermissions().contacts;
  const rows = useManagedRows<HotelContactView>({
    noun: "contact",
    testIdPrefix: "contact",
    remove,
    copy: {
      verb: "Remove",
      done: "removed",
      description: "This takes the contact off the hotel.",
    },
    renderEditor: ({ open, item, onClose }) => (
      <ContactEditSheet hotelId={hotelId} open={open} contact={item} onClose={onClose} />
    ),
  });
  return (
    <Stack gap={1} testID="contact-section">
      <Row gap={3} align="center" justify="between" wrap>
        <Text variant="subheading" accessibilityRole="header" className="shrink">
          People to ring
        </Text>
        {canCreate ? (
          <Button variant="link" size="sm" onPress={rows.add} testID="contact-section-add">
            Add a contact
          </Button>
        ) : null}
      </Row>
      {contacts.length === 0 ? (
        <Text tone="muted" className="text-md">
          {canCreate ? "None yet. Add the hotel’s events and bookings people." : "None yet."}
        </Text>
      ) : (
        contacts.map((contact) => <ContactRow key={contact.id} contact={contact} rows={rows} />)
      )}
      {rows.sheets}
    </Stack>
  );
}
