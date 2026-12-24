import { FilterChip, ScrollRow } from "@ampm/ui";

export interface FileChipsProps<View extends string> {
  readonly chips: readonly {
    readonly view: View;
    readonly label: string;
    readonly count: number;
  }[];
  readonly view: View;
  readonly onView: (view: View) => void;
}

/**
 * The chips over a wedding's files (Admin-Files, Portal-Files): each a way to look at them, with how many it shows. One
 * way is no choice, so nothing is drawn for it.
 *
 *   <FileChips chips={filesChips(files)} view={view} onView={setView} />
 */
export function FileChips<View extends string>({ chips, view, onView }: FileChipsProps<View>) {
  if (chips.length < 2) return null;
  return (
    <ScrollRow
      bleeds
      contentClassName="gap-2"
      accessibilityLabel="Which files"
      testID="files-views"
    >
      {chips.map((chip) => (
        <FilterChip
          key={chip.view}
          label={chip.label}
          count={chip.count}
          selected={chip.view === view}
          onPress={() => onView(chip.view)}
          testID={`files-view-${chip.view}`}
        />
      ))}
    </ScrollRow>
  );
}
