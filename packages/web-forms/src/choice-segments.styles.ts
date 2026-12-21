import {
  cn,
  filterChipLabelStyles,
  filterChipStyles,
  segmentLabelStyles,
  segmentStyles,
  segmentedTrackStyles,
} from "@ampm/ui/styles";

import { peerFocusRingStyles } from "./peer-focus.styles";

/**
 * The pill choices of the site's forms (W6), from the kit's SegmentedControl recipes on DOM radios:
 *
 *   solid  the request switch: the two segments share the width of one track (the kit's segmented
 *          control: the chosen one midnight on paper, peacock on night).
 *   soft   a field's value ("Best way to reach you"): separate pills, each as wide as its word, the
 *          chosen one filled.
 *   outline  a field's value on the public site's paper card (Web-Contact): separate pills, outlined
 *          until one is chosen, 44 tall on a phone and 50 from a tablet; an option may carry an icon.
 */
export type ChoiceLook = "solid" | "soft" | "outline";

const VARIANT = { solid: "pill", soft: "tabs" } as const;

/** Separate pills, each as wide as its word, in a row that wraps. */
const OUTLINE_ROW = "flex flex-row flex-wrap gap-2";

/** Around the pills: one track across the field, or a row that wraps on a narrow phone. */
export function choiceTrackStyles(look: ChoiceLook): string {
  if (look === "outline") return OUTLINE_ROW;
  return cn(
    segmentedTrackStyles({ variant: VARIANT[look], fullWidth: true }),
    look === "soft" && "flex-wrap",
  );
}

/** The label around a pill: the hover and press group, sharing the track's width by look. */
export function choiceTargetStyles(look: ChoiceLook): string {
  return cn("group relative flex min-w-0", look === "solid" ? "flex-1" : "flex-none");
}

/**
 * The visible pill, a 44px target with the kit's segment hover and press (through the label) and the
 * focus ring of the hidden radio before it.
 */
export function choicePillStyles(look: ChoiceLook, isChecked: boolean): string {
  if (look === "outline")
    return cn(
      filterChipStyles({ selected: isChecked, nested: true }),
      "md:min-h-12.5",
      !isChecked && "border-field-line bg-transparent",
      peerFocusRingStyles,
    );
  return cn(
    segmentStyles({
      variant: VARIANT[look],
      selected: isChecked,
      nested: true,
      fullWidth: look === "solid",
    }),
    look === "solid" && "px-3 md:px-3",
    peerFocusRingStyles,
  );
}

/** The word, in the ink of its pill. */
export function choiceLabelStyles(look: ChoiceLook, isChecked: boolean): string {
  if (look === "outline")
    return cn(filterChipLabelStyles({ selected: isChecked }), "whitespace-nowrap");
  return cn(
    segmentLabelStyles({ variant: VARIANT[look], state: isChecked ? "selected" : "default" }),
    "whitespace-nowrap",
  );
}
