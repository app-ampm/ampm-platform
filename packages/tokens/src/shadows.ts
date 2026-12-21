/**
 * Rings and what is left of Peacock Night's rims. Festival Night has no drop shadow, rim or glow: a card
 * is told from the background by its colour. The rims go with GlassPanel in step 12 of the build plan.
 *
 * `shadow-halo` is the ring of the focused control, 3px wide and 2 away (not `focus`: that name is a
 * colour, and the shadow-colour utility would win). It reads the scope's own colours, so it is midnight
 * on paper and gold on night. `shadow-halo-night` is the ring of a coloured card that can itself be
 * pressed: the card carries its scope, but its ring falls on the night around it.
 */
const ring = (gap: string, line: string): string => `0 0 0 2px ${gap}, 0 0 0 5px ${line}`;

export const shadows = {
  none: "none",
  rim: "inset 0 1px 0 0 rgba(241, 235, 221, 0.12)",
  "rim-peacock": "inset 0 1px 0 0 rgba(241, 235, 221, 0.2)",
  "rim-gold": "inset 0 1px 0 0 rgba(221, 184, 97, 0.35)",
  halo: ring("rgb(var(--color-surface))", "rgb(var(--color-focus))"),
  "halo-night": ring("rgb(14, 21, 52)", "rgb(221, 184, 97)"),
} as const;
