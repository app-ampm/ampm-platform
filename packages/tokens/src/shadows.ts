/**
 * The focus rings. Festival Night has no drop shadow: a card is told from the background by its colour.
 *
 * `shadow-halo` is the ring of the focused control, 3px wide and 2 away (not `focus`: that name is a
 * colour, and the shadow-colour utility would win). It reads the scope's own colours, so it is midnight
 * on paper and gold on night. `shadow-halo-night` is the ring of a coloured card that can itself be
 * pressed: the card carries its scope, but its ring falls on the night around it; `shadow-halo-day` is the same
 * for a card on one of the team's light pages. `shadow-halo-inside` is
 * the same line drawn within the edge, for a table's row: the table scrolls sideways and cuts off
 * whatever is drawn outside it.
 */
const ring = (gap: string, line: string): string => `0 0 0 2px ${gap}, 0 0 0 5px ${line}`;

export const shadows = {
  none: "none",
  halo: ring("rgb(var(--color-surface))", "rgb(var(--color-focus))"),
  "halo-night": ring("rgb(14, 21, 52)", "rgb(221, 184, 97)"),
  "halo-day": ring("rgb(255, 253, 248)", "rgb(11, 95, 99)"),
  "halo-inside": "inset 0 0 0 3px rgb(var(--color-focus))",
} as const;
