/**
 * Corner radii: Dusk. Corners stay nearly square: 2 on a button and a status label, 3 on a field and a picture,
 * 4 on a card, a panel and a sheet. Only what is round by nature stays round (`rounded-full`: a filter chip, an
 * avatar, a switch, a count). The names are the ones the code already uses, so `rounded-3xl` is simply a card.
 */
export const radii = {
  none: "0px",
  xs: "0.125rem", // 2 · buttons, status labels, checkboxes, the mark beside a dish
  sm: "0.125rem", // 2
  DEFAULT: "0.1875rem", // 3 · fields, pictures, rows and inner cards, code cells
  md: "0.1875rem", // 3
  lg: "0.25rem", // 4 · any card
  xl: "0.25rem", // 4
  bar: "0.25rem", // 4 · a message, the writing field of a chat
  "2xl": "0.25rem", // 4 · panels at a desk
  "3xl": "0.25rem", // 4 · ivory cards at a desk, the top corners of a sheet
  full: "9999px",
} as const;

/**
 * Line weights (`border`, `border-1.5`…). A panel or an ivory card has no outline: a line is a rule inside
 * a card, a field or the secondary button (all 1). The heavier names stay for the parts that still ask for them.
 */
export const borderWidth = {
  DEFAULT: "1px",
  "0": "0px",
  "1.5": "1px",
  "2": "2px",
  "2.5": "1.5px",
  "3": "3px",
  "4": "4px",
} as const;
