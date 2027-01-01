import { View } from "react-native";

import { Button, DataTable, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";

/** One person on a wedding, in the words of the table. */
export interface PersonLine {
  readonly id: string;
  readonly name: string;
  /** What they do at AMPM, or who they are to the couple. */
  readonly role: string;
  /** What they are on this wedding: "Runs it", "Invited 22 December". */
  readonly standing: string;
  /** Whether that is still waited for. */
  readonly isWaiting: boolean;
  /** Opens what can be changed; left out where nothing can. */
  readonly onChange: (() => void) | undefined;
}

export interface PeopleTableProps {
  readonly people: readonly PersonLine[];
  /** The two headings between the name and Change. */
  readonly headings: readonly [role: string, standing: string];
  /** Before each person's id: "team". */
  readonly testIDPrefix: string;
}

function ChangeButton({
  person,
  testID,
}: {
  readonly person: PersonLine;
  readonly testID: string;
}) {
  if (!person.onChange) return null;
  return (
    <Button
      variant="link"
      size="sm"
      onPress={person.onChange}
      accessibilityLabel={`Change ${person.name}`}
      className="self-start"
      testID={testID}
    >
      Change
    </Button>
  );
}

const columnsOf = ({
  headings,
  testIDPrefix,
}: Omit<PeopleTableProps, "people">): readonly DataTableColumn<PersonLine>[] => [
  {
    key: "name",
    header: "Name",
    width: 130,
    grow: true,
    render: ({ id, name }) => (
      <View testID={`${testIDPrefix}-${id}`}>
        <Text weight="semibold" tone="primary" className="text-md">
          {name}
        </Text>
      </View>
    ),
  },
  {
    key: "role",
    header: headings[0],
    width: 160,
    render: ({ role }) => <Text className="text-md">{role}</Text>,
  },
  {
    key: "standing",
    header: headings[1],
    width: 160,
    render: ({ standing, isWaiting }) => (
      <StatusMark label={standing} tone={isWaiting ? "danger" : "info"} />
    ),
  },
  {
    key: "change",
    header: "",
    width: 90,
    render: (person) => (
      <ChangeButton person={person} testID={`${testIDPrefix}-${person.id}-change`} />
    ),
  },
];

/**
 * The people of one side of a wedding as a table (AWedPeople): who each is, what they are to it, and Change for whom
 * the reader may change.
 *
 *   <PeopleTable people={lines} headings={["Role", "On this wedding"]} testIDPrefix="team" />
 */
export function PeopleTable({ people, ...table }: PeopleTableProps) {
  return (
    <TablePanel>
      <DataTable columns={columnsOf(table)} rows={people} keyExtractor={({ id }) => id} />
    </TablePanel>
  );
}
