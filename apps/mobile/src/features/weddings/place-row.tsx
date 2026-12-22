import type { ReactNode } from "react";
import { View } from "react-native";

import { Button, cn, Row, Stack, Text } from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";
import { InternalHint } from "@/features/hotels-admin/internal-hint";

/** Someone to ring at a hotel or a venue. */
export interface PlaceContact {
  readonly id: string;
  /** What to call them; a venue may have a number and no name. */
  readonly name: string;
  /** What they do there: "Events manager". */
  readonly role: string | null;
  readonly phone: string | null;
  readonly email: string | null;
}

export interface PlaceRowProps {
  readonly name: string;
  /** Under the name: where it is, how many it holds. */
  readonly line?: string | undefined;
  /** What it is to the wedding: a StatusChip. */
  readonly chip?: ReactNode;
  readonly contacts: readonly PlaceContact[];
  /** The team's own words about it. */
  readonly notes: string | null;
  readonly isFirst: boolean;
  /** Opens what can be changed; left out where nothing can. */
  readonly onChange?: (() => void) | undefined;
  readonly testID: string;
}

function Contact({ contact, testID }: { readonly contact: PlaceContact; readonly testID: string }) {
  const { name, role, phone, email } = contact;
  const reach = [phone, email].filter(Boolean).join(", ");
  return (
    <Stack gap={2} testID={testID}>
      <View>
        <Text weight="bold">{role ? `${name}, ${role}` : name}</Text>
        {reach ? (
          <Text tone="muted" className="text-md">
            {reach}
          </Text>
        ) : null}
      </View>
      <Row gap={2} wrap>
        <ContactButtons name={name} phone={phone} email={email} size="sm" testID={testID} />
      </Row>
    </Stack>
  );
}

/** What only the team reads about a place, said to be so. */
function TeamNote({ notes, testID }: { readonly notes: string; readonly testID: string }) {
  return (
    <Stack gap={1} testID={testID}>
      <InternalHint text="Only the team sees this" />
      <Text>{notes}</Text>
    </Stack>
  );
}

/** What it is called, where it is and what it is to the wedding, with the way to change it. */
function PlaceHeading(props: Omit<PlaceRowProps, "contacts" | "notes" | "isFirst">) {
  const { name, line, chip, onChange, testID } = props;
  return (
    <Row gap={3} align="start" justify="between">
      <Stack gap={1.5} className="min-w-0 flex-1 items-start">
        <View>
          <Text weight="extrabold" className="text-lg">
            {name}
          </Text>
          {line ? (
            <Text tone="muted" className="text-md">
              {line}
            </Text>
          ) : null}
        </View>
        {chip}
      </Stack>
      {onChange ? (
        <Button
          variant="secondary"
          size="sm"
          onPress={onChange}
          accessibilityLabel={`Change ${name}`}
          testID={`${testID}-change`}
        >
          Change
        </Button>
      ) : null}
    </Row>
  );
}

/**
 * One hotel or venue of a wedding: what it is to the wedding, who to ring there and the team's note, with
 * the way to change it.
 *
 *   <PlaceRow name="The Lake Pavilion" line="Udaipur" chip={…} contacts={people} notes={null} isFirst testID="…" />
 */
export function PlaceRow({ contacts, notes, isFirst, ...place }: PlaceRowProps) {
  const { testID } = place;
  return (
    <Stack
      gap={3}
      className={cn("py-3.5", isFirst ? "pt-0.5" : "border-t border-subtle")}
      testID={testID}
    >
      <PlaceHeading {...place} />
      {contacts.map((contact) => (
        <Contact key={contact.id} contact={contact} testID={`${testID}-contact-${contact.id}`} />
      ))}
      {notes ? <TeamNote notes={notes} testID={`${testID}-notes`} /> : null}
    </Stack>
  );
}
