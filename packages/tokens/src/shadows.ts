/**
 * The focus rings. Dusk has no drop shadow: depth is the panel's colour and the photograph.
 *
 * `shadow-halo` is the ring of the focused control, 2px wide and 2 away (not `focus`: that name is a
 * colour, and the shadow-colour utility would win). It reads the scope's own colours, so it is obsidian
 * on ivory and gold on obsidian. `shadow-halo-night` is the ring of a coloured card that can itself be
 * pressed: the card carries its scope, but its ring falls on the page around it; `shadow-halo-day` is the same
 * ring under its old name, until the last step takes it out. `shadow-halo-inside` is
 * the same line drawn within the edge, for a table's row: the table scrolls sideways and cuts off
 * whatever is drawn outside it.
 */
const ring = (gap: string, line: string): string => `0 0 0 2px ${gap}, 0 0 0 4px ${line}`;

const ON_THE_PAGE = ring("rgb(21, 21, 21)", "rgb(205, 178, 131)");

export const shadows = {
  none: "none",
  halo: ring("rgb(var(--color-surface))", "rgb(var(--color-focus))"),
  "halo-night": ON_THE_PAGE,
  "halo-day": ON_THE_PAGE,
  "halo-inside": "inset 0 0 0 2px rgb(var(--color-focus))",
} as const;
