import { View } from "react-native";

import { Button, Card, Row, Stack, Text } from "@ampm/ui";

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

export interface PlaceTileProps {
  readonly name: string;
  /** Under the name: where it is, how many it holds. */
  readonly line?: string | undefined;
  /** What it is to the wedding: "Main hotel". */
  readonly role?: string | undefined;
  readonly contacts: readonly PlaceContact[];
  /** The team's own words about it. */
  readonly notes: string | null;
  /** Opens what can be changed; left out where nothing can. */
  readonly onChange?: (() => void) | undefined;
  readonly testID: string;
}

function Contact({ contact, testID }: { readonly contact: PlaceContact; readonly testID: string }) {
  const { name, role, phone, email } = contact;
  const reach = [phone, email].filter(Boolean).join(", ");
  return (
    <Stack gap={3} className="border-t border-subtle pt-3.5" testID={testID}>
      <View>
        <Text weight="semibold" className="text-md">
          {role ? `${name}, ${role}` : name}
        </Text>
        {reach ? (
          <Text tone="muted" className="text-sm">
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
    <Stack gap={1} className="border-t border-subtle pt-3.5" testID={testID}>
      <InternalHint text="Only the team sees this" />
      <Text className="text-md">{notes}</Text>
    </Stack>
  );
}

/** What it is called, where it is and what it is to the wedding, with the way to change it. */
function PlaceHeading(props: Omit<PlaceTileProps, "contacts" | "notes">) {
  const { name, line, role, onChange, testID } = props;
  return (
    <View>
      <Row gap={4} align="center" justify="between">
        <Text variant="heading" className="min-w-0 flex-1">
          {name}
        </Text>
        {onChange ? (
          <Button
            variant="link"
            size="sm"
            onPress={onChange}
            accessibilityLabel={`Change ${name}`}
            testID={`${testID}-change`}
          >
            Change
          </Button>
        ) : null}
      </Row>
      {role ? (
        <Text weight="semibold" className="text-md">
          {role}
        </Text>
      ) : null}
      {line ? (
        <Text tone="muted" className="text-md">
          {line}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * One hotel or venue of a wedding on a panel: what it is to the wedding, who to ring there and the team's note, with
 * the way to change it.
 *
 *   <PlaceTile name="The Lake Pavilion" line="Udaipur" role="Main hotel" contacts={people} notes={null} testID="…" />
 */
export function PlaceTile({ contacts, notes, ...place }: PlaceTileProps) {
  const { testID } = place;
  return (
    <Card className="gap-4 p-5 lg:px-7 lg:py-6" testID={testID}>
      <PlaceHeading {...place} />
      {contacts.map((contact) => (
        <Contact key={contact.id} contact={contact} testID={`${testID}-contact-${contact.id}`} />
      ))}
      {notes ? <TeamNote notes={notes} testID={`${testID}-notes`} /> : null}
    </Card>
  );
}
