import type { Cue, CueStatus } from "@ampm/core";

import type { Door } from "@/features/wedding-day/door-buttons";

import type { FunctionSheetProps } from "./function-sheet";

/** Where a moment can go on the night, from anywhere: what was pressed by mistake is put right. */
const WAYS = [
  { key: "start", label: "Start it", to: "in_progress", icon: "activity" },
  { key: "done", label: "Mark done", to: "done", icon: "check" },
  { key: "back", label: "Back to come", to: "pending", icon: undefined },
] as const satisfies readonly (Pick<Door, "key" | "label" | "icon"> & { to: CueStatus })[];

/**
 * What the reader can do with a moment of the sheet: say where it is while its function goes on, change what it says, or
 * take it off.
 *
 *   <CueRow doors={{ isOpen, onToggle, buttons: cueDoors(props, cue, isTheirs) }} … />
 */
export function cueDoors(
  { entry, may, open, presses }: Pick<FunctionSheetProps, "entry" | "may" | "open" | "presses">,
  cue: Cue,
  isTheirs: boolean,
): readonly Door[] {
  const onTheNight = presses && may.canMove(isTheirs) ? presses : null;
  const ways = onTheNight ? WAYS.filter(({ to }) => to !== cue.status) : [];
  const canSkip = onTheNight !== null && cue.status !== "skipped";
  return [
    ...ways.map(({ to, ...way }) => ({
      ...way,
      onPress: () => onTheNight?.move(cue, to),
    })),
    ...(canSkip
      ? [{ key: "skip", label: "Skip", onPress: () => open({ sheet: "skip", target: cue }) }]
      : []),
    ...(may.canChange
      ? [
          {
            key: "change",
            label: "Change",
            onPress: () => open({ sheet: "cue", target: { function: entry.function, cue } }),
          },
        ]
      : []),
    ...(may.canRemove
      ? [
          {
            key: "remove",
            label: "Take it off",
            onPress: () => open({ sheet: "remove", target: cue }),
          },
        ]
      : []),
  ];
}
