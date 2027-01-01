import { View } from "react-native";

import type { ComparedCourse, ComparedDish } from "@ampm/core";
import { DataTable, Text, useLayoutAt, type DataTableColumn } from "@ampm/ui";

import { TablePanel } from "@/components/table-panel";
import { WaitingWords } from "@/components/waiting-words";
import type { ComparedVersion } from "@/features/menus/compared-version";
import { changeName, dishSpoken } from "@/features/menus/menu-look";

import type { DishPlace } from "./courses";
import { madeWords, suitsWords } from "./menus.format";

/** One dish of the table, and where it stands on the menu. */
interface DishLine {
  readonly compared: ComparedDish;
  readonly course: string;
  readonly at: DishPlace;
}

const linesOf = (courses: readonly ComparedCourse[]): readonly DishLine[] =>
  courses.flatMap(({ name, dishes }, course) =>
    dishes.map((compared, dish) => ({ compared, course: name, at: { course, dish } })),
  );

/** Its name and what is in it; on a phone what became of it too, which has no column there. */
function DishName({ line, since }: { readonly line: DishLine; readonly since: number | null }) {
  const { compared, at } = line;
  const { dish, change } = compared;
  const made = madeWords(dish);
  return (
    <View className="gap-0.5" testID={`course-${at.course}-dish-${at.dish}`}>
      <Text weight="semibold" tone="primary" className="text-md">
        {dish.name}
      </Text>
      {made ? (
        <Text tone="muted" className="text-sm">
          {made}
        </Text>
      ) : null}
      {since !== null && change ? (
        <WaitingWords>{`${changeName(change)} since version ${since}`}</WaitingWords>
      ) : null}
    </View>
  );
}

const Words = ({ children }: { readonly children: string }) => (
  <Text className="text-md">{children}</Text>
);

function columnsOf(since: number | null, isWide: boolean): readonly DataTableColumn<DishLine>[] {
  const columns: DataTableColumn<DishLine>[] = [
    {
      key: "dish",
      header: "Dish",
      width: 150,
      grow: true,
      render: (line) => <DishName line={line} since={isWide ? null : since} />,
    },
    {
      key: "course",
      header: "Course",
      width: 120,
      minWidth: 108,
      render: ({ course }) => <Words>{course}</Words>,
    },
    {
      key: "suits",
      header: "Suits",
      width: 156,
      minWidth: 130,
      render: ({ compared }) => <Words>{suitsWords(compared.dish)}</Words>,
    },
  ];
  if (since === null || !isWide) return columns;
  const changed: DataTableColumn<DishLine> = {
    key: "since",
    header: `Since version ${since}`,
    width: 132,
    minWidth: 112,
    render: ({ compared: { change } }) =>
      change ? <WaitingWords>{changeName(change)}</WaitingWords> : null,
  };
  return [...columns, changed];
}

export interface MenuDishesProps {
  readonly compared: ComparedVersion;
  /** Opens the dish at this place to change it; left out where the menu is only read. */
  readonly onDish?: ((at: DishPlace) => void) | undefined;
}

/**
 * The dishes of a version in the order they are served (AMenuTeam): each with its course, whom it suits, and whether it
 * is new or changed since the version before. With `onDish` a row is the way to change it.
 *
 *   <MenuDishes compared={comparedVersion(menu.versions, version)} onDish={(at) => open({ kind: "dish", at })} />
 */
export function MenuDishes({ compared, onDish }: MenuDishesProps) {
  const isWide = useLayoutAt("md");
  return (
    <TablePanel testID="menu-dishes">
      <DataTable
        columns={columnsOf(compared.since, isWide)}
        rows={linesOf(compared.courses)}
        // A menu can serve one dish twice, so its place is what tells it from the others.
        keyExtractor={({ at }) => `${at.course}-${at.dish}`}
        onRowPress={onDish ? ({ at }) => onDish(at) : undefined}
        rowAccessibilityLabel={onDish ? (line) => `Change ${dishSpoken(line.compared)}` : undefined}
      />
    </TablePanel>
  );
}
