/**
 * Corner radii: Festival Night. Controls are pills (`rounded-full`: buttons, chips, tabs, segmented
 * controls, a search box on night); cards are soft, and the bigger the card the rounder it is.
 */
export const radii = {
  none: "0px",
  xs: "0.25rem", // 4 · the small square that names a colour in a chart, and the mark beside a dish
  sm: "0.5625rem", // 9 · checkboxes, small square marks
  DEFAULT: "1rem", // 16 · fields, rows and inner cards inside a card, code cells
  md: "1rem",
  lg: "1.375rem", // 22 · a small card inside a list
  xl: "1.5rem", // 24 · any card on a phone
  bar: "1.625rem", // 26 · the top corners of the docked tab bar
  "2xl": "1.75rem", // 28 · night cards at a desk
  "3xl": "2rem", // 32 · paper cards at a desk, the top corners of a sheet
  full: "9999px",
} as const;

/**
 * Line weights (`border`, `border-1.5`…). A night or paper card has no outline: a line is a rule inside
 * a card (1), a field or the secondary button (1.5), a disabled button's dashes (2) or an empty
 * checkbox (2.5).
 */
export const borderWidth = {
  DEFAULT: "1px",
  "0": "0px",
  "1.5": "1.5px",
  "2": "2px",
  "2.5": "2.5px",
  "3": "3px",
  "4": "4px",
} as const;
