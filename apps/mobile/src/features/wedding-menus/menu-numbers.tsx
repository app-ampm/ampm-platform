import { useGivenNumbers } from "@ampm/api-client";
import type { MenuCourses, MenuDetail, Plates } from "@ampm/core";
import { Button, DataTable, InternalPanel, Row, Text, type DataTableColumn } from "@ampm/ui";
import { View } from "react-native";

import { TablePanel } from "@/components/table-panel";
import { WaitingWords } from "@/components/waiting-words";
import { FunctionGiven } from "@/features/given-numbers/function-given";
import { useNumbersPermissions } from "@/features/given-numbers/use-numbers-permissions";
import { headcountHref, plateRows, restWords } from "@/features/guests/headcount.format";
import { usePageLink } from "@/navigation/use-page-link";

import { leftOut } from "./menus.format";

type Numbers = NonNullable<MenuDetail["numbers"]>;

/** Those who eat one kind of food, by now and as the hotel was last told. */
interface EatsLine {
  readonly key: string;
  readonly label: string;
  readonly now: number;
  readonly told: number;
}

/** Everybody first, then food by food; what only the hotel's numbers have is still said, as nobody. */
function eatsLines({ coming, ...now }: Numbers, told: Plates | undefined): readonly EatsLine[] {
  const rows = plateRows(now);
  const before = told ? plateRows(told) : [];
  const gone = before.filter(({ key }) => !rows.some((row) => row.key === key));
  return [
    { key: "all", label: "Everybody", now: coming, told: told?.guests ?? 0 },
    ...[...rows, ...gone.map((row) => ({ ...row, guests: 0 }))].map(({ key, label, guests }) => ({
      key,
      label,
      now: guests,
      told: before.find((row) => row.key === key)?.guests ?? 0,
    })),
  ];
}

const Figure = ({ children }: { readonly children: number }) => (
  <Text className="text-md">{children.toLocaleString("en-IN")}</Text>
);

const EATS: DataTableColumn<EatsLine> = {
  key: "eats",
  header: "Eats",
  width: 96,
  grow: true,
  render: ({ label }) => (
    <Text weight="semibold" tone="primary" className="text-md">
      {label}
    </Text>
  ),
};
const NOW: DataTableColumn<EatsLine> = {
  key: "now",
  header: "Coming",
  width: 84,
  render: ({ now }) => <Figure>{now}</Figure>,
};
const TOLD: DataTableColumn<EatsLine> = {
  key: "told",
  header: "Hotel told",
  width: 96,
  render: ({ told }) => <Figure>{told}</Figure>,
};

function EatsTable({ numbers, told }: { readonly numbers: Numbers; readonly told?: Plates }) {
  return (
    <TablePanel>
      <DataTable
        columns={told ? [EATS, NOW, TOLD] : [EATS, NOW]}
        rows={eatsLines(numbers, told)}
        keyExtractor={({ key }) => key}
        stackBelow={false}
      />
    </TablePanel>
  );
}

/** How many of those asked are not coming or have not said, and whoever would find nothing marked for them. */
function OpenWords({ numbers, courses }: Pick<MenuNumbersProps, "numbers" | "courses">) {
  const { invited, coming, maybe, noReply } = numbers;
  const rest = restWords({ maybe, noReply, notComing: invited - coming - maybe - noReply });
  const missing = leftOut(numbers, courses);
  return (
    <>
      {rest ? <Text className="text-md">{rest}</Text> : null}
      {missing.length > 0 ? (
        <View className="gap-1" testID="menu-left-out">
          <WaitingWords>Not on the menu yet</WaitingWords>
          <Text className="text-md">{missing.join(" ")}</Text>
        </View>
      ) : null}
    </>
  );
}

function HeadcountLink({ projectId }: Pick<MenuNumbersProps, "projectId">) {
  const link = usePageLink();
  return (
    <Row>
      <Button
        variant="link"
        {...link(headcountHref(projectId))}
        accessibilityLabel="The headcount of the whole wedding"
        testID="menu-headcount"
      >
        Headcount
      </Button>
    </Row>
  );
}

export interface MenuNumbersProps {
  readonly projectId: string;
  readonly menu: Pick<MenuDetail, "function">;
  readonly numbers: Numbers;
  /** The dishes of the version that is looked at, which have to feed those who come. */
  readonly courses: MenuCourses;
  /** Whether the wedding still takes changes. */
  readonly isOpen: boolean;
}

/**
 * How many come to a menu's function and what they eat, as they answered by now (AC-11.1), beside what the hotel was
 * told to cook for, and whoever would find nothing marked for them (AMenuTeam).
 *
 *   <MenuNumbers {...{ projectId, menu, numbers, isOpen }} courses={version.courses} />
 */
export function MenuNumbers({ projectId, menu, numbers, courses, isOpen }: MenuNumbersProps) {
  const { canRead } = useNumbersPermissions();
  const { data } = useGivenNumbers(projectId, { enabled: canRead });
  const told = data?.functions.find(({ id }) => id === menu.function.id)?.given[0]?.plates;
  const isAsked = numbers.invited > 0;
  return (
    <InternalPanel
      label="Counted from the guests’ answers. Only the team sees this"
      className="gap-3"
      testID="menu-numbers"
    >
      {isAsked ? (
        <>
          <EatsTable numbers={numbers} {...(told ? { told } : {})} />
          <OpenWords {...{ numbers, courses }} />
        </>
      ) : (
        <Text className="text-md">
          {`Nobody is asked to ${menu.function.name} yet, so there are no numbers.`}
        </Text>
      )}
      <FunctionGiven {...{ projectId, isOpen }} functionId={menu.function.id} />
      {isAsked ? <HeadcountLink projectId={projectId} /> : null}
    </InternalPanel>
  );
}
