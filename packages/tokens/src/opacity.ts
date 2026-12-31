/**
 * Opacity steps: the `/n` in `bg-primary/8` and `text-primary/70`, and `opacity-n`. Festival Night's
 * cards are solid, so a tint is only for a moment or a state (Tailwind v3 accepts no step that is not
 * a key here):
 *
 *   5 to 16    a fill under the pointer, a press on a button with no fill of its own
 *   24 to 30   the divider of a faint list, a drawing behind words
 *   45         a box, a switch or a drawing that is off; never words, which take 70
 *   50 to 75   the scrim behind a sheet, a picture's shade under its words, a locked tab's name (70), words that are off (70)
 *   80 to 90   a press or a hover on a solid button or a card
 */
export const opacity = {
  "0": "0",
  "5": "0.05",
  "6": "0.06",
  "8": "0.08",
  "12": "0.12",
  "14": "0.14",
  "16": "0.16",
  "24": "0.24",
  "25": "0.25",
  "30": "0.3",
  "45": "0.45",
  "50": "0.5",
  "70": "0.7",
  "75": "0.75",
  "80": "0.8",
  "85": "0.85",
  "90": "0.9",
  "100": "1",
} as const;
